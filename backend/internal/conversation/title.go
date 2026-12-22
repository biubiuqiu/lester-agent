package conversation

import (
	"context"
	"errors"
	"log/slog"
	"regexp"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/biubiuqiu/lester-agent/backend/internal/eventlog"
	"github.com/biubiuqiu/lester-agent/backend/internal/model"
	modelruntime "github.com/biubiuqiu/lester-agent/backend/internal/model/runtime"
	"github.com/biubiuqiu/lester-agent/backend/internal/toolcontext"
	"github.com/biubiuqiu/lester-agent/backend/prompts"
	"github.com/google/uuid"
)

// Never show the raw message in the rail, even briefly or on provider failure.
func provisionalTitle(content string) string {
	if strings.HasPrefix(content, "已上传附件：") {
		return "附件处理"
	}
	text := strings.ToLower(firstRunes(content, 512))
	for _, topic := range []struct{ pattern, name string }{
		{"报错|故障|修复|排查", "问题排查"},
		{"网页|网站|首页", "网页设计"},
		{"数据|图表|报表", "数据分析"},
		{"文档|文章|报告", "文档整理"},
		{"代码|编程|开发", "代码开发"},
		{"设计|界面|交互|动效", "界面设计"},
	} {
		for _, term := range strings.Split(topic.pattern, "|") {
			if strings.Contains(text, term) {
				return topic.name
			}
		}
	}
	if strings.ContainsFunc(text, func(r rune) bool { return unicode.Is(unicode.Han, r) }) {
		return "新对话"
	}
	return "New conversation"
}

func firstRunes(s string, n int) string {
	for i := range s {
		if n == 0 {
			return s[:i]
		}
		n--
	}
	return s
}

var privateTitleText = regexp.MustCompile(`(?i)https?://[^\s]+|[\w.+-]+@[\w.-]+|(?:api[_ -]?key|token|password|密码|密钥|令牌)\s*[:=：]\s*\S+|(?:sk-|ghp_|github_pat_|bearer\s+)[a-z0-9._-]+|[a-z0-9_-]{32,}|[0-9]{9,}`)

func titleSource(content string) string {
	content = strings.TrimSpace(content)
	// The generated upload-only message includes the original file names.
	if strings.HasPrefix(content, "已上传附件：") {
		return ""
	}
	// Bound regexp work even when the user pasted a very large document.
	// Keep some extra context on either side for redaction before cropping.
	if len(content) > 4096 {
		end := len(content) - 2048
		for !utf8.RuneStart(content[end]) {
			end++
		}
		start := 2048
		for !utf8.RuneStart(content[start]) {
			start--
		}
		content = content[:start] + " … " + content[end:]
	}
	text := privateTitleText.ReplaceAllString(content, " ")
	text = strings.Join(strings.Fields(text), " ")
	if utf8.RuneCountInString(text) <= 1600 {
		return text
	}
	// Keep the request at the end of a long paste as well as the opening goal.
	runes := []rune(text)
	return string(runes[:1000]) + " … " + string(runes[len(runes)-600:])
}

func cleanTitle(response *model.ModelResponse, source string) string {
	if response == nil || len(response.ToolCalls) > 0 {
		return ""
	}
	title := strings.TrimSpace(response.Content)
	if strings.ContainsAny(title, "\r\n<>") || privateTitleText.MatchString(title) {
		return ""
	}
	const decoration = " #*\"'“”‘’「」《》`。.!！?？"
	title = strings.Trim(title, decoration)
	for _, prefix := range []string{"标题：", "标题:", "Title:", "title:"} {
		title = strings.TrimPrefix(title, prefix)
	}
	title = strings.Trim(strings.Join(strings.Fields(title), " "), "*\"'“”‘’「」《》` ")
	if title == "" || strings.EqualFold(title, strings.Trim(source, decoration)) || strings.ContainsFunc(title, func(r rune) bool { return unicode.IsControl(r) || unicode.Is(unicode.Cf, r) }) {
		return ""
	}
	limit := 48
	if strings.ContainsFunc(title, func(r rune) bool {
		return unicode.In(r, unicode.Han, unicode.Hiragana, unicode.Katakana, unicode.Hangul)
	}) {
		limit = 22
	}
	if utf8.RuneCountInString(title) > limit {
		return ""
	}
	return title
}

// Title generation reuses the accepted model. It never acquires the conversation
// execution guard, holds a DB connection during inference or delays the reply.
func (e *runExecutor) startTitle(c Conversation, messages []Message, run, actor uuid.UUID, client model.ModelClient, deployment model.Deployment) {
	if !c.autoTitle || len(messages) == 0 || messages[0].Role != "user" || messages[0].Seq != 1 || messages[0].RunID == nil || *messages[0].RunID != run {
		return
	}
	source := titleSource(messages[0].Content)
	if source == "" {
		return
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.stopping || e.titleJobs >= 4 {
		return
	}
	parent := e.queueContext
	if parent == nil {
		parent = context.Background()
	}
	e.titleJobs++
	e.tasks.Add(1)
	go func() {
		defer e.tasks.Done()
		defer func() {
			e.mu.Lock()
			e.titleJobs--
			e.mu.Unlock()
			if recover() != nil {
				slog.Warn("conversation title generation interrupted", "run_id", run)
			}
		}()
		ctx, cancel := context.WithTimeout(modelruntime.WithActor(parent, actor), 12*time.Second)
		defer cancel()
		e.service.generateTitle(ctx, c, run, client, deployment, source)
	}()
}

func (s *Service) generateTitle(ctx context.Context, c Conversation, run uuid.UUID, client model.ModelClient, deployment model.Deployment, source string) {
	request := model.ModelRequest{
		Model: deployment.ModelID, System: prompts.ConversationTitle, MaxTokens: 96, DisableThinking: true,
		Messages: []model.Message{{Role: "user", Content: source}},
	}
	var estimator toolcontext.Estimator
	budget, err := estimator.Evaluate(request, toolcontext.BudgetConfig{ContextWindow: deployment.ContextWindow, OutputReserve: request.MaxTokens, PolicyWindow: deployment.PolicyWindow})
	if err != nil || budget.Exceeded {
		return
	}
	index, err := s.startModelRequest(ctx, run, "title", budget)
	if err != nil {
		return
	}
	response, requestErr := client.Generate(ctx, request)
	var usage *modelruntime.NormalizedUsage
	if response != nil {
		usage = response.NormalizedUsage
	}
	title := cleanTitle(response, source)
	if requestErr == nil && title == "" {
		requestErr = errors.New("invalid title response")
	}
	if err = s.finishModelRequest(ctx, run, index, usage, requestErr); err != nil || requestErr != nil || ctx.Err() != nil {
		return
	}
	if err = s.saveTitle(ctx, c, run, title); err != nil && ctx.Err() == nil {
		slog.Warn("could not save conversation title", "run_id", run)
	}
}

func (s *Service) saveTitle(ctx context.Context, c Conversation, run uuid.UUID, title string) error {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	// A manual rename opts out even when it happens to match our fallback.
	// Naming is metadata only and must not move an old conversation to the top.
	tag, err := tx.Exec(ctx, `UPDATE conversations SET title=$3,auto_title=false
		WHERE workspace_id=$1 AND id=$2 AND auto_title AND title=$4`, c.WorkspaceID, c.ID, title, c.Title)
	if err != nil || tag.RowsAffected() == 0 {
		return err
	}
	if err = eventlog.Append(ctx, tx, run, c.ID, "CONVERSATION_TITLE_UPDATED", map[string]any{"title": title}); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

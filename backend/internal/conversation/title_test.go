package conversation

import (
	"context"
	"strings"
	"testing"
	"unicode/utf8"

	"github.com/biubiuqiu/lester-agent/backend/internal/model"
	modelruntime "github.com/biubiuqiu/lester-agent/backend/internal/model/runtime"
	"github.com/google/uuid"
)

func TestTitleSourceAndFallback(t *testing.T) {
	prompt := "请帮我设计一个网页 " + strings.Repeat("不同的要求🙂", 800) + " 重点是修复导航栏"
	source := titleSource(prompt)
	if !strings.HasPrefix(source, "请帮我设计一个网页") || !strings.HasSuffix(source, "重点是修复导航栏") || !utf8.ValidString(source) || utf8.RuneCountInString(source) > 1603 {
		t.Fatal("long prompts must keep the opening and final instruction within budget")
	}
	if got := provisionalTitle(prompt); got != "网页设计" {
		t.Fatalf("fallback = %q", got)
	}
	if got := titleSource("检查配置 sk-test-example password=private demo@example.com https://example.com/path"); got != "检查配置" {
		t.Fatalf("redaction = %q", got)
	}
	if titleSource("已上传附件：private.pdf") != "" || titleSource("   ") != "" {
		t.Fatal("empty and attachment-only input should skip naming")
	}
}

func TestCleanTitle(t *testing.T) {
	if got := cleanTitle(&model.ModelResponse{Content: "帮我设计网页"}, "帮我设计网页！"); got != "" {
		t.Fatalf("echo with only punctuation removed = %q", got)
	}
	for input, want := range map[string]string{
		"标题：“会话动效与自动命名”。":                "会话动效与自动命名",
		"**Refine the project sidebar**": "Refine the project sidebar",
		"请帮我优化这个界面":                      "",
		"注释\n第二行":                        "",
		"https://example.com":            "",
		"secret sk-test-example":         "",
		"账号\u202e重置":                     "",
		strings.Repeat("界", 23):          "",
		strings.Repeat("word ", 15):      "",
	} {
		if got := cleanTitle(&model.ModelResponse{Content: input}, "请帮我优化这个界面"); got != want {
			t.Errorf("cleanTitle(%q) = %q, want %q", input, got, want)
		}
	}
}

func TestTitleGenerationOnceWithDurableNotification(t *testing.T) {
	f := newTranscriptFixture(t, false)
	ctx := context.Background()
	s := f.service
	c, err := s.Create(ctx, f.workspaceID, f.userID, "lester", "", uuid.Nil)
	if err != nil {
		t.Fatal(err)
	}
	// Use real acceptance, without starting a sandbox or calling a provider.
	s.executor.stopping = true
	prompt := "帮我优化一下会话列表的动效，" + strings.Repeat("现在转圈很粗糙，", 12) + "还希望能自动命名"
	submission := uuid.New()
	run, err := s.SendSubmission(ctx, f.workspaceID, f.userID, c.ID, submission, prompt, nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	again, err := s.SendSubmission(ctx, f.workspaceID, f.userID, c.ID, submission, prompt, nil, nil, nil)
	if err != nil || again != run {
		t.Fatalf("retry = %v, %v", again, err)
	}
	s.executor.stopping = false
	c, messages, err := s.Get(ctx, f.workspaceID, c.ID)
	if err != nil || !c.autoTitle || c.Title != "界面设计" || len(messages) != 1 {
		t.Fatalf("first task %q, %d messages, %v", c.Title, len(messages), err)
	}
	const title = "会话动效与自动命名"
	client := &checkpointModel{generate: func(ctx context.Context, r model.ModelRequest) (*model.ModelResponse, error) {
		actor, ok := modelruntime.Actor(ctx)
		if !ok || actor != f.userID || r.Model != "fixture" || len(r.Tools) != 0 || r.System == "" || len(r.Messages) != 1 || r.Messages[0].Role != "user" || r.Messages[0].Content != prompt || !r.DisableThinking || r.MaxTokens != 96 {
			t.Error("unexpected title request")
		}
		return &model.ModelResponse{Content: title, NormalizedUsage: &modelruntime.NormalizedUsage{Source: modelruntime.UsageActual, InputTokens: 80, OutputTokens: 9}}, nil
	}}
	deployment := model.Deployment{ModelID: "fixture"}
	s.executor.startTitle(c, messages, run, f.userID, client, deployment)
	s.executor.tasks.Wait()
	after, history, err := s.Get(ctx, f.workspaceID, c.ID)
	if err != nil || after.Title != title || after.autoTitle || !after.UpdatedAt.Equal(c.UpdatedAt) || len(history) != 1 || history[0].Content != prompt {
		t.Fatalf("after naming %q, %d messages, %v", after.Title, len(history), err)
	}
	s.executor.startTitle(after, history, run, f.userID, client, deployment)
	s.executor.startTitle(c, messages, uuid.New(), f.userID, client, deployment)
	s.executor.tasks.Wait()
	if client.generateCalls != 1 {
		t.Fatalf("generated %d times", client.generateCalls)
	}
	var events, usage int
	err = s.db.QueryRow(ctx, `SELECT count(*) FROM run_events e JOIN run_event_outbox o ON e.id=o.event_id WHERE e.run_id=$1 AND e.type='CONVERSATION_TITLE_UPDATED' AND e.payload->>'title'=$2`, run, title).Scan(&events)
	if err != nil || events != 1 {
		t.Fatalf("events %d, %v", events, err)
	}
	applyTestMigration(t, s.db, "000039_conversation_titles.down.sql")
	applyTestMigration(t, s.db, "000039_conversation_titles.up.sql")
	err = s.db.QueryRow(ctx, `SELECT count(*) FROM model_request_usage WHERE run_id=$1 AND purpose='title' AND status='completed' AND usage->>'input_tokens'='80'`, run).Scan(&usage)
	if err != nil || usage != 1 {
		t.Fatalf("usage %d, %v", usage, err)
	}
}

func TestTitleNeverReplacesExistingOrManualNames(t *testing.T) {
	f := newTranscriptFixture(t, false)
	ctx := context.Background()
	s := f.service
	legacy, _, err := s.Get(ctx, f.workspaceID, f.conversationID)
	if err != nil || legacy.autoTitle {
		t.Fatalf("legacy opted in: %v", err)
	}
	explicit, err := s.Create(ctx, f.workspaceID, f.userID, "lester", "新对话", uuid.Nil)
	if err != nil {
		t.Fatal(err)
	}
	explicit, _, err = s.Get(ctx, f.workspaceID, explicit.ID)
	if err != nil || explicit.autoTitle {
		t.Fatalf("explicit name opted in: %v", err)
	}
	c, err := s.Create(ctx, f.workspaceID, f.userID, "lester", "", uuid.Nil)
	if err != nil {
		t.Fatal(err)
	}
	f.conversationID = c.ID
	run := f.startRun(t, "画一张图")
	pinned := true
	if err = s.Organize(ctx, f.workspaceID, c.ID, OrganizationUpdate{Pinned: &pinned}); err != nil {
		t.Fatal(err)
	}
	c, _, err = s.Get(ctx, f.workspaceID, c.ID)
	if err != nil || !c.autoTitle {
		t.Fatalf("pin changed naming preference: %v", err)
	}
	// Same text still counts as a deliberate choice. The pending job holds c.
	manual := c.Title
	if err = s.Organize(ctx, f.workspaceID, c.ID, OrganizationUpdate{Title: &manual}); err != nil {
		t.Fatal(err)
	}
	if err = s.saveTitle(ctx, c, run, "迟到的标题"); err != nil {
		t.Fatal(err)
	}
	after, _, err := s.Get(ctx, f.workspaceID, c.ID)
	if err != nil || after.autoTitle || after.Title != manual {
		t.Fatalf("manual name overwritten %q, %v", after.Title, err)
	}
}

func TestInvalidTitleLeavesRunAndLaterTurnsAlone(t *testing.T) {
	f := newTranscriptFixture(t, false)
	ctx := context.Background()
	s := f.service
	c, err := s.Create(ctx, f.workspaceID, f.userID, "lester", "", uuid.Nil)
	if err != nil {
		t.Fatal(err)
	}
	f.conversationID = c.ID
	run := f.startRun(t, "看看这里的代码")
	client := &checkpointModel{generate: func(context.Context, model.ModelRequest) (*model.ModelResponse, error) {
		return &model.ModelResponse{Content: "我可以帮你。\n第一步"}, nil
	}}
	s.executor.startTitle(c, f.messages(t), run, f.userID, client, model.Deployment{ModelID: "fixture"})
	s.executor.tasks.Wait()
	after, messages, err := s.Get(ctx, f.workspaceID, c.ID)
	if err != nil || after.Title != c.Title || after.RunStatus != "running" || len(messages) != 1 || client.generateCalls != 1 {
		t.Fatalf("invalid result affected conversation: title=%q state=%q calls=%d err=%v", after.Title, after.RunStatus, client.generateCalls, err)
	}
	if err = s.finishCompletedRun(ctx, run, c.ID); err != nil {
		t.Fatal(err)
	}
	second := f.startRun(t, "继续处理")
	s.executor.startTitle(after, f.messages(t), second, f.userID, client, model.Deployment{ModelID: "fixture"})
	s.executor.tasks.Wait()
	if client.generateCalls != 1 {
		t.Fatal("later turn retried title generation")
	}
}

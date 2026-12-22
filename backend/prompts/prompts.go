package prompts

import (
	"embed"
	"fmt"
	"strings"
)

//go:embed base.txt platform_rules.txt agent_builder.txt permission_reviewer.txt personal_assistant.txt personas/*.txt
var files embed.FS

type Skill struct {
	Slug, Name, Description string
}

const ChartSkillSlug = "openui-charts"
const ChartSkillSource = "builtin/skills/" + ChartSkillSlug + "/SKILL.md"

//go:embed skills/openui-charts/SKILL.md
var chartSkill string

//go:embed conversation_title.txt
var ConversationTitle string

func ChartSkill() string { return chartSkill }

func availableSkills(skills []Skill) string {
	var available strings.Builder
	available.WriteString("<available_skills>\n")
	_, metadata, _ := strings.Cut(chartSkill, "\ndescription: ")
	description, _, _ := strings.Cut(metadata, "\n")
	fmt.Fprintf(&available, "- %s | %s\n", ChartSkillSlug, description)
	for _, skill := range skills {
		if skill.Slug != ChartSkillSlug {
			fmt.Fprintf(&available, "- %s | %s | %s | path: .agent/skills/%s/SKILL.md\n", skill.Slug, skill.Name, skill.Description, skill.Slug)
		}
	}
	available.WriteString("</available_skills>")
	return available.String()
}

func Compose(persona, conversationID, workspaceID, model, computerStatus string, skills []Skill) (string, error) {
	parts := make([]string, 0, 4)
	for _, name := range []string{"base.txt", "personas/" + strings.ToLower(persona) + ".txt", "platform_rules.txt"} {
		body, err := files.ReadFile(name)
		if err != nil {
			return "", err
		}
		parts = append(parts, strings.TrimSpace(string(body)))
	}
	conversationPath := "/workspace/conversations/" + conversationID
	runtime := fmt.Sprintf("<runtime>\nconversation_id: %s\nworkspace_id: %s\nagent: %s\nmodel: %s\ncomputer:\n  status: %s\n  workspace_path: %s\n  file_tool_root: .\n</runtime>", conversationID, workspaceID, persona, model, computerStatus, conversationPath)
	parts = append(parts, runtime)
	parts = append(parts, availableSkills(skills))
	return strings.Join(parts, "\n\n"), nil
}

func ComposeCustom(instructions, conversationID, workspaceID, model, computerStatus string, skills []Skill) (string, error) {
	base, err := files.ReadFile("base.txt")
	if err != nil {
		return "", err
	}
	rules, err := files.ReadFile("platform_rules.txt")
	if err != nil {
		return "", err
	}
	runtime := fmt.Sprintf("<runtime>\nconversation_id: %s\nworkspace_id: %s\nmodel: %s\ncomputer:\n  status: %s\n  workspace_path: /workspace/conversations/%s\n  file_tool_root: .\n</runtime>", conversationID, workspaceID, model, computerStatus, conversationID)
	parts := []string{strings.TrimSpace(string(base)), "<agent_instructions>\n" + instructions + "\n</agent_instructions>", strings.TrimSpace(string(rules)), runtime}
	parts = append(parts, availableSkills(skills))
	return strings.Join(parts, "\n\n"), nil
}

func AgentBuilder() (string, error) {
	data, err := files.ReadFile("agent_builder.txt")
	return string(data), err
}

func PermissionReviewer() (string, error) {
	data, err := files.ReadFile("permission_reviewer.txt")
	return string(data), err
}

func PersonalAssistant() (string, error) {
	data, err := files.ReadFile("personal_assistant.txt")
	return string(data), err
}

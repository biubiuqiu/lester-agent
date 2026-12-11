package prompts

import (
	"strings"
	"testing"
)

func TestCompositionOrder(t *testing.T) {
	prompt, err := Compose("lester", "c", "w", "m", "running", []Skill{{Slug: "code-review", Name: "Code Review", Description: "Review code"}})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Index(prompt, "autonomous AI agent") > strings.Index(prompt, "Your name is Lester") || strings.Index(prompt, "Your name is Lester") > strings.Index(prompt, "The Computer") {
		t.Fatal("unexpected prompt order")
	}
	if !strings.Contains(prompt, "<available_skills>") || !strings.Contains(prompt, ".agent/skills/code-review/SKILL.md") {
		t.Fatal("installed skill was not added to the prompt")
	}
}

func TestAgentDesignerPersona(t *testing.T) {
	prompt, err := Compose("agent-designer", "c", "w", "m", "running", nil)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(prompt, "智能体设计师") || !strings.Contains(prompt, "save_agent") {
		t.Fatal("Agent Designer instructions missing from composed prompt")
	}
}

func TestChartSkillDiscovery(t *testing.T) {
	for _, compose := range []func(string, string, string, string, string, []Skill) (string, error){Compose, ComposeCustom} {
		prompt, err := compose("lester", "c", "w", "m", "running", nil)
		if err != nil {
			t.Fatal(err)
		}
		if !strings.Contains(prompt, ChartSkillSlug+" | Call load_skill before showing an inline OpenUI chart in chat") || !strings.Contains(prompt, "whether the user asks or you decide") || strings.Contains(prompt, "Chart(") || strings.Contains(prompt, "#2563EB") {
			t.Fatal("expected only chart discovery metadata in the prompt")
		}
	}
}

package agenttool

import (
	"context"
	"strings"
	"testing"

	"github.com/biubiuqiu/lester-agent/backend/prompts"
)

func TestLoadBuiltinChartSkill(t *testing.T) {
	tool := LoadSkill{}
	value, err := tool.Execute(context.Background(), Environment{}, []byte(`{"name":"openui-charts"}`))
	if err != nil {
		t.Fatal(err)
	}
	result := value.(map[string]any)
	if result["source_path"] != prompts.ChartSkillSource || result["truncated"] != false || !strings.Contains(result["content"].(string), "colors?: string[]") {
		t.Fatal("expected complete built-in grammar with colors")
	}
	if _, err := tool.Execute(context.Background(), Environment{}, []byte(`{"name":"openui-charts-extra"}`)); err == nil {
		t.Fatal("other skills still require installation")
	}
}

package runtime

import (
	"context"
	"encoding/json"
)

type Message struct {
	Role, Content string
	// Private provider state for the current run; never part of the saved transcript.
	ReasoningContent *string    `json:"-"`
	ToolCallID       string     `json:"tool_call_id,omitempty"`
	ToolCalls        []ToolCall `json:"tool_calls,omitempty"`
	RunID            string     `json:"-"` // Local transcript provenance, never a provider wire field.
	MessageID        string     `json:"-"`
	Seq              int64      `json:"-"`
}

type Tool struct {
	Name, Description string
	InputSchema       map[string]any
}

type ToolCall struct {
	ID        string          `json:"id"`
	Name      string          `json:"name"`
	Arguments json.RawMessage `json:"arguments"`
	Index     int             `json:"-"`
}

type Request struct {
	Model           string
	System          string
	Messages        []Message
	Tools           []Tool
	MaxTokens       int
	DisableThinking bool `json:"disable_thinking,omitempty"`
	Temperature     *float64
	ResponseSchema  *JSONSchema
}

// JSONSchema requests a provider-enforced structured response. Adapters must
// preserve it; a provider rejection must never silently retry as plain text.
type JSONSchema struct {
	Name   string
	Schema map[string]any
	// Only tool-free consumers that independently validate every field may opt
	// into JSON object mode after an explicit unsupported-json_schema rejection.
	// Approval and ordinary execution requests leave this false.
	AllowJSONMode bool
}

type Event struct {
	Type            string
	Delta           string
	ReasoningDelta  *string `json:"-"`
	ToolCall        *ToolCall
	ToolCalls       []*ToolCall
	Usage           map[string]int
	NormalizedUsage *NormalizedUsage
	Err             error
}

type Response struct {
	Content         string
	ToolCalls       []ToolCall
	Usage           map[string]int
	NormalizedUsage *NormalizedUsage
}

type Capabilities struct {
	Streaming, Tools, Vision, Reasoning, PromptCaching, StructuredOutput, TokenCounting bool
}

type Client interface {
	Generate(context.Context, Request) (*Response, error)
	Stream(context.Context, Request) (<-chan Event, error)
	Capabilities(context.Context, string) (Capabilities, error)
}

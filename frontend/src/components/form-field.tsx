"use client";

import { cloneElement, useId, useState, type ComponentPropsWithRef, type ReactElement } from "react";
import type { SelectorOptionData } from "@astryxdesign/core/Selector";
import { Field } from "@astryxdesign/core/Field";
import { TextInput, type TextInputType, type TextInputProps } from "@astryxdesign/core/TextInput";
import { TextArea, type TextAreaProps as AstryxTextAreaProps } from "@astryxdesign/core/TextArea";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";

type Control = ReactElement<{ id?: string; disabled?: boolean }>;
type InputProps = ComponentPropsWithRef<"input">;
type TextAreaProps = ComponentPropsWithRef<"textarea">;
// Keep the selected value on a single line. The menu needs the full name
// to distinguish deployments with a shared prefix.
export function renderModelOption({ label, value }: SelectorOptionData) {
  return <span className="model-option-name">{label ?? value}</span>;
}

export function FormField({ label, children, className }: { label: string; children: Control; className?: string }) {
  const generatedId = useId();
  const id = children.props.id ?? generatedId;
  return <Field className={className} label={label} inputID={id} isDisabled={children.props.disabled}>
    {cloneElement(children, { id })}
  </Field>;
}

export function FormTextInput({
  label, fieldClassName, className, value, defaultValue, autoFocus, disabled, readOnly, name, type, size, autoCapitalize, autoCorrect, onChange, ...props
}: InputProps & { label: string; fieldClassName?: string } & Pick<TextInputProps, "isLabelHidden" | "startIcon" | "hasClear" | "description" | "status">) {
  const [localValue, setLocalValue] = useState(() => String(defaultValue ?? ""));
  return <TextInput {...props} size={size && size < 24 ? "sm" : undefined} autoCapitalize={autoCapitalize as TextInputProps["autoCapitalize"]} hasAutoCorrect={autoCorrect ? autoCorrect === "on" : undefined} type={type as TextInputType} label={label} aria-label={props["aria-label"] || label || undefined}
    containerClassName={fieldClassName ?? className} htmlName={name} {...{ disabled }}
    isDisabled={disabled} isRequired={props.required} isReadOnly={readOnly} hasAutoFocus={autoFocus}
    value={value === undefined ? localValue : String(value)}
    onChange={(next, event) => {
      if (value === undefined) setLocalValue(next);
      onChange?.(event);
    }} />;
}

export function FormTextArea({
  label, fieldClassName, className, value, defaultValue, autoFocus, disabled, readOnly, name, maxLength, autoCapitalize, autoCorrect, spellCheck, onChange, ...props
}: TextAreaProps & { label: string; fieldClassName?: string } & Pick<AstryxTextAreaProps, "isLabelHidden" | "description" | "status">) {
  const [localValue, setLocalValue] = useState(() => String(defaultValue ?? ""));
  return <TextArea {...props} autoCapitalize={autoCapitalize as AstryxTextAreaProps["autoCapitalize"]} hasAutoCorrect={autoCorrect ? autoCorrect === "on" : undefined} hasSpellCheck={spellCheck == null ? undefined : spellCheck !== false && spellCheck !== "false"} label={label} aria-label={props["aria-label"] || label || undefined}
    containerClassName={fieldClassName ?? className} htmlName={name} {...{ disabled }}
    isDisabled={disabled} isRequired={props.required} isReadOnly={readOnly} hasAutoFocus={autoFocus}
    htmlMaxLength={maxLength} value={value === undefined ? localValue : String(value)}
    onChange={(next, event) => {
      if (value === undefined) setLocalValue(next);
      onChange?.(event);
    }} />;
}

export function FormCheckbox({ label, name, defaultChecked = false, disabled }: {
  label: string; name: string; defaultChecked?: boolean; disabled?: boolean;
}) {
  const [checked, setChecked] = useState(defaultChecked);
  return <CheckboxInput label={label} value={checked} htmlName={name} isDisabled={disabled} onChange={setChecked} />;
}

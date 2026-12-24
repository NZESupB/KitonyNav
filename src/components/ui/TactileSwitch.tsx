import { useContext, useId } from "react";
import { FormControlsDisabled } from "./ThemedSelect";

type TactileSwitchProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
};

export function TactileSwitch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id,
}: TactileSwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const labelId = `${switchId}-label`;
  const descId = description ? `${switchId}-desc` : undefined;
  const formDisabled = useContext(FormControlsDisabled);
  const unavailable = disabled || formDisabled;

  return (
    <div className={`switch-row ${unavailable ? "is-disabled" : ""}`}>
      <div className="switch-copy">
        <label htmlFor={switchId} id={labelId} className="switch-label">
          {label}
        </label>
        {description && (
          <small id={descId} className="switch-desc">
            {description}
          </small>
        )}
      </div>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={descId}
        disabled={unavailable}
        className={`tactile-switch ${checked ? "is-checked" : ""}`}
        onClick={() => {
          if (!unavailable) onCheckedChange(!checked);
        }}
      >
        <span className="tactile-switch-thumb" aria-hidden="true" />
      </button>
    </div>
  );
}

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (next: number) => void;
}

export function Stepper({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: StepperProps) {
  const dec = () => onChange(Math.max(min, Number((value - step).toFixed(2))));
  const inc = () => onChange(Math.min(max, Number((value + step).toFixed(2))));

  return (
    <div className="stepper-row">
      <span className="stepper-label">{label}</span>
      <div className="stepper-controls">
        <button
          type="button"
          className="btn btn-icon"
          onClick={dec}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
        >
          −
        </button>
        <span className="stepper-value" dir="ltr">
          {displayValue}
        </span>
        <button
          type="button"
          className="btn btn-icon"
          onClick={inc}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

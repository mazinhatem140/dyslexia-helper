import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "../App";

describe("ReadAssist UI", () => {
  it("switches UI language to Arabic RTL and back to English LTR", () => {
    render(<App />);
    const switchBtn = screen.getByRole("button", { name: /التبديل إلى الواجهة العربية/i });
    fireEvent.click(switchBtn);

    expect(document.documentElement.dir).toBe("rtl");
    expect(screen.getByText(/ابدأ جلسة قراءة هادئة/i)).toBeInTheDocument();

    const enBtn = screen.getByRole("button", { name: /Switch interface to English/i });
    fireEvent.click(enBtn);
    expect(document.documentElement.dir).toBe("ltr");
  });

  it("loads an Arabic sample and hides letter spacing in Reader settings", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Try Arabic example/i }));
    fireEvent.click(screen.getByRole("button", { name: /Open reader/i }));

    expect(screen.getByRole("button", { name: /Listen/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reading settings/i }));
    expect(screen.getByText(/Hidden for Arabic/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Arabic online voice/i)).toBeInTheDocument();
  });

  it("navigates to Account & privacy page with 16+ confirmation in sign-up", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /^Account$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Create account/i }));
    expect(screen.getByText(/16 years or older/i)).toBeInTheDocument();
  });
});

"use client";

export default function ThemeToggle({ label }: { label: string }) {
  function toggle() {
    const cur =
      document.documentElement.getAttribute("data-theme") || "light";
    const next = cur === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }

  return (
    <button
      onClick={toggle}
      aria-label={label}
      className="nav-btn"
    >
      ◐
    </button>
  );
}

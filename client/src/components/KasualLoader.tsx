import { useEffect, useState } from "react";

type KasualLoaderProps = {
  onDone?: () => void;
};

export default function KasualLoader({ onDone }: KasualLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [dots, setDots] = useState(0);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // Read cached theme before app mounts
  useEffect(() => {
    const cached = localStorage.getItem("theme");
    if (cached === "dark" || cached === "light") {
      setTheme(cached);
    }
  }, []);

  function getBaseText(p: number) {
    if (p < 25) return "getting ready";
    if (p < 75) return "cooking databases";
    if (p < 100) return "Waiting for AI to serve";
    return "ready";
  }

  // Dot animation
  useEffect(() => {
    const dotTimer = setInterval(() => {
      setDots((prev) => (prev + 1) % 4);
    }, 400);
    return () => clearInterval(dotTimer);
  }, []);

  // Fake loader progress
  useEffect(() => {
    const loader = setInterval(() => {
      setProgress((prev) => {
        const next = prev + Math.random() * 12;
        if (next >= 100) {
          clearInterval(loader);
          setTimeout(() => {
            onDone?.();
          }, 400);
          return 100;
        }
        return next;
      });
    }, 500);

    return () => clearInterval(loader);
  }, [onDone]);

  const displayText = getBaseText(progress) + ".".repeat(dots);

  // Theme based colors
  const bgColor = theme === "dark" ? "#0e0e0f" : "#ffffff";
  const textColor = theme === "dark" ? "#f5f5f5" : "#0e0e0f";

  return (
    <div style={{
      margin: 0,
      width: "100vw",
      height: "100vh",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      background: bgColor,
      fontFamily: '"Helvetica Neue", Arial, sans-serif',
      position: "fixed",
      inset: 0,
      zIndex: 9999
    }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" style={{ width:"100vw", height:"100vh" }}>

        {/* Brand */}
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="middle"
          fill="none"
          stroke={textColor}
          strokeWidth="0.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          fontSize="1.5vw"
          letterSpacing="0.2vw"
        >
          kasual.id
          <animate attributeName="stroke-dasharray" values="0 400;400 0" dur="2.5s" repeatCount="indefinite"/>
          <animate attributeName="stroke-dashoffset" values="400;0" dur="2.5s" repeatCount="indefinite"/>
        </text>

        {/* Progress text */}
        <text
          x="50%"
          y="72%"
          textAnchor="middle"
          dominantBaseline="middle"
          fill={textColor}
          fontSize="0.35vw"
          opacity="0.8"
        >
          {displayText}
        </text>

      </svg>
    </div>
  );
}

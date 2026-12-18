export function BrandMark({
  tone = "default",
  size = "md",
}: {
  tone?: "default" | "admin";
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "size-7 rounded-lg" : "size-8 rounded-xl";
  const bg =
    tone === "admin"
      ? "bg-[#F5B69E] text-[#1C1736]"
      : "bg-[#2B244D] text-[#8DB9FD]";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center ${dim} ${bg}`}
    >
      <svg
        width={size === "sm" ? 16 : 18}
        height={size === "sm" ? 16 : 18}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4 10.75L12 4.5L20 10.75V19C20 19.5523 19.5523 20 19 20H14.75V14.5C14.75 13.9477 14.3023 13.5 13.75 13.5H10.25C9.69772 13.5 9.25 13.9477 9.25 14.5V20H5C4.44772 20 4 19.5523 4 19V10.75Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

export function BrandLogo({
  tone = "default",
  compact = false,
}: {
  tone?: "default" | "admin";
  compact?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <BrandMark tone={tone} size={compact ? "sm" : "md"} />
      {!compact ? (
        <span
          className={`text-[15px] font-semibold tracking-[-0.025em] ${
            tone === "admin" ? "text-white" : "text-[#1E1B3A]"
          }`}
        >
          Stayly
          {tone === "admin" ? (
            <span className="ml-2 rounded-md bg-[#F5B69E]/20 px-1.5 py-0.5 text-[11px] font-medium text-[#F5B69E]">
              Admin
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

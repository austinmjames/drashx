export const DX_PATH = "M0 0h286c179 0 316 153 316 350S465 700 286 700H0V482c0-98 77-178 174-178v224h112c89 0 162-79 162-178s-73-178-162-178H166C74 172 0 98 0 0Zm396 0h181c50 0 93 29 114 71l333 629h-89c-47 0-91-25-114-68L593 204C547 114 483 40 396 0Zm371 174 53-101C844 28 886 0 935 0h89L850 330ZM395 700c88-38 151-93 198-185l72-145 81 155-51 107c-22 43-65 68-117 68Z";

export function DxMonogram({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1024 700" className={className} fill="currentColor" focusable="false">
      <path d={DX_PATH} />
    </svg>
  );
}

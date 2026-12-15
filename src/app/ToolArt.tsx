const paths = [
  <g key="walk">
    <path fill="#8d532f" d="M5 3h6v11h5v2h3v4H4v-5h1z" />
    <path fill="#efaa4b" d="M4 3h8v3H4zM6 7h2v6H6z" />
    <path fill="#43352f" d="M4 19h16v2H4z" />
  </g>,
  <g key="plow">
    <path stroke="#79482c" strokeWidth="4" d="M4 21L18 4" />
    <path stroke="#dd9851" strokeWidth="2" d="M4 20L18 3" />
    <path fill="#465565" d="M9 3h8v2h3v3h2v7h-3v-3h-3V9h-3V6H9z" />
    <path fill="#c1e3df" d="M13 4h4v2h2v3h-2V7h-4z" />
  </g>,
  <g key="plant">
    <path fill="#855130" d="M3 20h3v-2h4v-2h5v2h4v2h2v2H3z" />
    <path fill="#36703e" d="M11 17V9H6V7H4V3h6v2h2v3h2V5h3V3h5v6h-3v2h-5v6z" />
    <path fill="#95bf3b" d="M5 4h4v2h2v2H8V6H5zm11 3h2V5h3v2h-2v2h-3z" />
  </g>,
  <g key="water">
    <path
      fill="#355d72"
      d="M3 5h9v3h5v3h2V9h3v4h-3v3h-3v4H5v-4H2v-2H1V7h2zm1 3v5h2V8z"
      fillRule="evenodd"
    />
    <path fill="#60b9c7" d="M7 10h8v8H7zM9 4h3v5H9z" />
    <path fill="#cff5e9" d="M8 11h2v5H8z" />
  </g>,
  <g key="harvest">
    <path fill="#754530" d="M4 9h16v12H4zM2 8h20v3H2z" />
    <path fill="#e6a646" d="M5 12h14v2H5zm0 4h14v3H5z" />
    <path fill="#be4e38" d="M5 5h6v4H5zm8-1h5v5h-5z" />
    <path fill="#45814a" d="M7 2h3v3H7zm7-1h5v3h-5z" />
  </g>,
  <g key="pan">
    <path fill="#456d49" d="M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z" />
    <path fill="#b4ce6b" d="M4 6l4-2v13l-4 2zm12 1 4-2v13l-4 2z" />
    <path fill="#f6d789" d="M10 5l4 2v12l-4-2z" />
    <path fill="#ce5536" d="M11 8h6v5h-2v2h-2v-2h-2z" />
  </g>,
];
export function ToolArt({ index }: { index: number }) {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {paths[index]}
    </svg>
  );
}

// Lettering for the title screen. Every step is on the same pixel grid.
export function Title() {
  return (
    <h1 className="farmTitle">
      Devs Farm
      <svg aria-hidden="true" viewBox="0 0 104 65" shapeRendering="crispEdges">
        <defs>
          <linearGradient id="creamType" x2="0" y2="1">
            <stop stopColor="#fffdee" />
            <stop offset=".57" stopColor="#fff2bc" />
            <stop offset=".58" stopColor="#ffde8f" />
            <stop offset="1" stopColor="#ffc165" />
          </linearGradient>
          <linearGradient id="goldType" x2="0" y2="1">
            <stop stopColor="#fff79c" />
            <stop offset=".48" stopColor="#ffdc59" />
            <stop offset=".49" stopColor="#ffbc39" />
            <stop offset="1" stopColor="#ff9132" />
          </linearGradient>
          <g id="devsType" fillRule="evenodd">
            <path d="M18 9H32V10H35V12H37V15H38V24H37V27H35V29H32V30H18V26H20V13H18Z M26 13V26H30V25H31V24H32V15H31V14H30V13Z" />
            <path d="M40 17H42V15H51V16H53V18H54V24H45V26H53V29H51V30H43V29H41V27H40V25H39V19H40Z M45 19V21H49V19Z" />
            <path d="M55 15H62V19H61V22H62V25H64V22H65V19H64V15H71V19H70V22H69V25H68V27H67V29H66V30H60V29H59V27H58V25H57V22H56V19H55Z" />
            <path d="M74 16H76V15H85V19H77V21H83V22H85V24H86V27H85V29H83V30H72V26H80V24H75V23H73V22H72V18H73V17H74Z" />
          </g>
          <g id="farmType" fillRule="evenodd">
            <path d="M11 34H30V41H26V39H19V44H27V48H19V53H22V57H11V53H13V38H11Z" />
            <path d="M31 41H33V40H43V41H45V43H46V53H47V57H41V56H39V57H32V56H30V54H29V48H30V47H32V46H40V44H31Z M35 50V53H40V50Z" />
            <path d="M49 40H55V42H56V41H58V40H63V46H59V45H57V46H56V53H59V57H49V53H50V44H49Z" />
            <path d="M65 40H71V42H72V41H74V40H78V41H80V42H81V41H83V40H88V41H90V43H91V53H92V57H85V45H82V46H81V57H76V45H73V46H72V57H65V53H66V44H65Z" />
          </g>
          <path id="shine" d="M-1 -4H1V-1H3V1H1V4H-1V1H-3V-1H-1Z" />
          <g id="leaf">
            <path
              stroke="#432337"
              strokeWidth="2"
              d="M0 0H-5V-1H-7V-3H-9V-6H-11V-8H-4V-7H-1V-5H1V-1H2V2H0Z"
              fill="#428344"
            />
            <path
              d="M-10 -8H-4V-7H-1V-5H0V-3H-3V-4H-5V-5H-8V-6H-10Z"
              fill="#a9df4e"
            />
            <path d="M-9 -8H-5V-7H-9Z" fill="#fcfd96" />
          </g>
        </defs>
        <g stroke="#361a2c" strokeWidth="4" strokeLinejoin="round">
          {[3, 1, 0].map((y) => (
            <g key={y} transform={'translate(0 ' + y + ')'}>
              <use href="#devsType" />
              <use href="#farmType" />
            </g>
          ))}
        </g>
        <g fill="#a14725">
          <use href="#devsType" y="2" />
          <use href="#farmType" y="2" />
        </g>
        <use href="#devsType" fill="url(#creamType)" />
        <use href="#farmType" fill="url(#goldType)" />
        <path
          fill="#fff"
          d="M19 9H31V10H19ZM42 15H49V16H42ZM56 15H61V16H56ZM76 15H83V16H76Z"
        />
        <path
          fill="#fffcd9"
          d="M12 34H29V35H12ZM33 40H40V41H33ZM49 40H54V41H49ZM65 40H70V41H65ZM74 40H78V41H74ZM83 40H87V41H83Z"
        />
        <use href="#leaf" transform="translate(52 11) scale(.85)" />
        <use href="#leaf" transform="translate(54 10) scale(-1 1)" />
        <use href="#leaf" transform="translate(8 49) scale(.62)" />
        <use href="#leaf" transform="translate(94 51) scale(-.67 .67)" />
        <g fill="#fff7ae">
          <use className="starPoint" href="#shine" x="9" y="24" />
          <use className="starPoint" href="#shine" x="91" y="13" />
          <use href="#shine" x="96" y="32" />
          <path d="M12 16H14V18H12ZM87 34H89V36H87ZM4 34H6V36H4ZM97 21H99V23H97Z" />
        </g>
      </svg>
    </h1>
  );
}

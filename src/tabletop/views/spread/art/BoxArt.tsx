/*
 * Bind Desk's file box: the orange box and its folders (data-part 0 is the back panel, 1 to 12 the folders from the back, 13 and 14 the front faces).
 * Converted from the Figma export (binddesk/box.svg) into JSX so each part can be addressed. Ids are prefixed so several of these can share a page.
 */

/** `layer` splits the box around the grey folder (part 6, which is never drawn: the video card stands in for it, see fx/card.ts): "back" is what lies behind it (parts 0 to 5), "front" what lies in front (7 to 14). The card sits between the two. */
export type BoxLayer = "all" | "back" | "front";
const show = (layer: BoxLayer, n: number) => n !== 6 && (layer === "all" || (layer === "back" ? n < 6 : n > 6));

export default function BoxArt({ className = "", layer = "all" }: { className?: string; layer?: BoxLayer }) {
  return (
    <svg className={`bx-art ${className}`} viewBox="0 0 1238.5 1163.29" width={1238.5} height={1163.29} preserveAspectRatio="none" aria-hidden style={{ display: "block", overflow: "visible" }}>
      {show(layer, 0) ? (
      <g className="bx-part" data-part={0}>
        <path d="M501.641 148.812L2.39899 393.14V977.987L501.641 913.674V148.812Z" fill="#AA6B22" />
      </g>
      ) : null}
      {show(layer, 1) ? (
      <g className="bx-part" data-part={1}>
        <path d="M508.841 11.9975C508.841 5.84615 514.545 1.28177 520.547 2.63039L1181.4 151.128C1185.78 152.113 1188.9 156.004 1188.9 160.495V643.252C1188.9 648.554 1184.6 652.853 1179.3 652.853H518.442C513.14 652.853 508.841 648.554 508.841 643.252V11.9975Z" fill="url(#bx-paint0_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 2) ? (
      <g className="bx-part" data-part={2}>
        <path d="M465.638 42.4002C465.638 36.2489 471.341 31.6845 477.343 33.0331L1138.2 181.531C1142.58 182.515 1145.69 186.407 1145.69 190.898V673.655C1145.69 678.957 1141.39 683.255 1136.09 683.255H475.238C469.936 683.255 465.638 678.957 465.638 673.655V42.4002Z" fill="url(#bx-paint1_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 3) ? (
      <g className="bx-part" data-part={3}>
        <path d="M422.434 72.8022C422.434 66.6509 428.138 62.0865 434.14 63.4351L1094.99 211.933C1099.38 212.917 1102.49 216.809 1102.49 221.3V704.057C1102.49 709.359 1098.19 713.657 1092.89 713.657H432.035C426.733 713.657 422.434 709.359 422.434 704.057V72.8022Z" fill="url(#bx-paint2_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 4) ? (
      <g className="bx-part" data-part={4}>
        <path d="M379.231 103.205C379.231 97.0536 384.934 92.4892 390.936 93.8378L1051.79 242.335C1056.17 243.32 1059.29 247.211 1059.29 251.703V734.459C1059.29 739.762 1054.99 744.06 1049.68 744.06H388.831C383.529 744.06 379.231 739.762 379.231 734.459V103.205Z" fill="url(#bx-paint3_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 5) ? (
      <g className="bx-part" data-part={5}>
        <path d="M336.027 133.608C336.027 127.456 341.731 122.892 347.733 124.24L1008.59 272.738C1012.97 273.723 1016.08 277.614 1016.08 282.105V764.862C1016.08 770.164 1011.78 774.463 1006.48 774.463H345.628C340.326 774.463 336.027 770.164 336.027 764.862V133.608Z" fill="url(#bx-paint4_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 6) ? (
      <g className="bx-part" data-part={6}>
        <path d="M292.824 16.7976C292.824 10.6462 298.528 6.08186 304.529 7.43049L965.383 155.928C969.765 156.913 972.879 160.804 972.879 165.295V648.052C972.879 653.354 968.58 657.653 963.278 657.653H302.424C297.122 657.653 292.824 653.354 292.824 648.052V16.7976Z" fill="url(#bx-paint5_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 7) ? (
      <g className="bx-part" data-part={7}>
        <path d="M249.62 194.412C249.62 188.261 255.324 183.697 261.326 185.045L922.179 333.543C926.561 334.528 929.675 338.419 929.675 342.91V825.667C929.675 830.969 925.377 835.268 920.074 835.268H259.221C253.919 835.268 249.62 830.969 249.62 825.667V194.412Z" fill="url(#bx-paint6_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 8) ? (
      <g className="bx-part" data-part={8}>
        <path d="M206.417 224.815C206.417 218.664 212.121 214.099 218.122 215.448L878.976 363.946C883.358 364.93 886.472 368.821 886.472 373.313V856.07C886.472 861.372 882.173 865.67 876.871 865.67H216.017C210.715 865.67 206.417 861.372 206.417 856.07V224.815Z" fill="url(#bx-paint7_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 9) ? (
      <g className="bx-part" data-part={9}>
        <path d="M163.213 255.217C163.213 249.066 168.917 244.501 174.919 245.85L835.772 394.348C840.154 395.332 843.268 399.223 843.268 403.715V886.472C843.268 891.774 838.97 896.072 833.667 896.072H172.814C167.511 896.072 163.213 891.774 163.213 886.472V255.217Z" fill="url(#bx-paint8_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 10) ? (
      <g className="bx-part" data-part={10}>
        <path d="M120.01 285.62C120.01 279.468 125.714 274.904 131.715 276.253L792.569 424.75C796.951 425.735 800.065 429.626 800.065 434.117V916.874C800.065 922.177 795.766 926.475 790.464 926.475H129.61C124.308 926.475 120.01 922.177 120.01 916.874V285.62Z" fill="url(#bx-paint9_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 11) ? (
      <g className="bx-part" data-part={11}>
        <path d="M76.8062 316.022C76.8062 309.871 82.5101 305.307 88.5119 306.655L749.365 455.153C753.747 456.138 756.861 460.029 756.861 464.52V947.277C756.861 952.579 752.563 956.878 747.26 956.878H86.407C81.1047 956.878 76.8062 952.579 76.8062 947.277V316.022Z" fill="url(#bx-paint10_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 12) ? (
      <g className="bx-part" data-part={12}>
        <path d="M33.6028 346.424C33.6028 340.273 39.3067 335.709 45.3084 337.057L706.162 485.555C710.544 486.54 713.658 490.431 713.658 494.922V977.679C713.658 982.981 709.359 987.28 704.057 987.28H43.2035C37.9012 987.28 33.6028 982.981 33.6028 977.679V346.424Z" fill="url(#bx-paint11_linear_0_21)" />
      </g>
      ) : null}
      {show(layer, 13) ? (
      <g className="bx-part" data-part={13}>
        <path d="M0 398.432L739.26 578.447V1163.29H0V398.432Z" fill="#FFA033" />
      </g>
      ) : null}
      {show(layer, 14) ? (
      <g className="bx-part" data-part={14}>
        <path d="M1238.5 201.611L739.258 578.447V1163.29L1238.5 1098.98L1238.5 201.611Z" fill="#D4852B" />
      </g>
      ) : null}
      <defs>
      <linearGradient id="bx-paint0_linear_0_21" x1="848.869" y1="6.66866e-05" x2="848.869" y2="652.853" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint1_linear_0_21" x1="805.665" y1="30.4028" x2="805.665" y2="683.255" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint2_linear_0_21" x1="762.462" y1="60.8048" x2="762.462" y2="713.657" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint3_linear_0_21" x1="719.258" y1="91.2075" x2="719.258" y2="744.06" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint4_linear_0_21" x1="676.055" y1="121.61" x2="676.055" y2="774.463" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint5_linear_0_21" x1="632.851" y1="4.80016" x2="632.851" y2="657.653" gradientUnits="userSpaceOnUse">
        <stop stopColor="#ADADAD" />
        <stop offset="1" stopColor="#949494" />
      </linearGradient>
      <linearGradient id="bx-paint6_linear_0_21" x1="589.648" y1="182.415" x2="589.648" y2="835.268" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint7_linear_0_21" x1="546.444" y1="212.818" x2="546.444" y2="865.67" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint8_linear_0_21" x1="503.24" y1="243.22" x2="503.24" y2="896.072" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint9_linear_0_21" x1="460.037" y1="273.622" x2="460.037" y2="926.475" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint10_linear_0_21" x1="416.834" y1="304.025" x2="416.834" y2="956.878" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      <linearGradient id="bx-paint11_linear_0_21" x1="373.63" y1="334.427" x2="373.63" y2="987.28" gradientUnits="userSpaceOnUse">
        <stop offset="0.197115" stopColor="#EEEEEE" />
        <stop offset="0.413462" stopColor="#C9C9C9" />
        <stop offset="0.711538" stopColor="#B0B0B0" />
        <stop offset="1" stopColor="#666666" />
      </linearGradient>
      </defs>
    </svg>
  );
}

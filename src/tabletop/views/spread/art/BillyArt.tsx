/*
 * Billy & Buddy's left page: a mint backdrop, the jar, and thirteen coins. Each coin is a data-coin group.
 * Converted from the Figma export (billy/left.svg) into JSX so each part can be addressed. Ids are prefixed so several of these can share a page.
 */

export default function BillyArt({ className = "" }: { className?: string }) {
  return (
    <svg className={`bi-art ${className}`} viewBox="0 0 1238.5 1601.16" width={1238.5} height={1601.16} preserveAspectRatio="none" aria-hidden style={{ display: "block", overflow: "visible" }}>
      <g filter="url(#bi-filter0_n_0_20)">
        <g clipPath="url(#bi-clip0_0_20)">
          <rect width="1238.5" height="1601.16" fill="url(#bi-paint0_radial_0_20)" />
          <g className="bi-jar">
            <path d="M893.892 119V291.121C893.892 313.212 911.8 331.121 933.892 331.121H1019C1074.23 331.121 1119 375.893 1119 431.121V1382.64C1119 1437.87 1074.23 1482.64 1019 1482.64H219C163.772 1482.64 119 1437.87 119 1382.64V431.121C119 375.893 163.772 331.121 219 331.121H304.108C326.2 331.121 344.108 313.212 344.108 291.121V119H893.892Z" fill="white" />
            <path d="M893.892 119V291.121C893.892 313.212 911.8 331.121 933.892 331.121H1019C1074.23 331.121 1119 375.893 1119 431.121V1382.64C1119 1437.87 1074.23 1482.64 1019 1482.64H219C163.772 1482.64 119 1437.87 119 1382.64V431.121C119 375.893 163.772 331.121 219 331.121H304.108C326.2 331.121 344.108 313.212 344.108 291.121V119H893.892Z" fill="url(#bi-paint1_radial_0_20)" fillOpacity="0.4" />
            <path d="M893.892 119V291.121C893.892 313.212 911.8 331.121 933.892 331.121H1019C1074.23 331.121 1119 375.893 1119 431.121V1382.64C1119 1437.87 1074.23 1482.64 1019 1482.64H219C163.772 1482.64 119 1437.87 119 1382.64V431.121C119 375.893 163.772 331.121 219 331.121H304.108C326.2 331.121 344.108 313.212 344.108 291.121V119H893.892Z" fill="url(#bi-paint2_radial_0_20)" fillOpacity="0.8" />
          </g>
        <g className="bi-coin" data-coin={0}>
          <path d="M783.258 275.246L783.586 275.843C796.929 301.372 741.211 360.351 658.309 408.214C575.408 456.078 496.471 474.842 481.034 450.521L480.681 449.939L454.34 404.316L756.918 229.623L783.258 275.246Z" fill="#FFCC4A" />
          <ellipse cx="605.629" cy="316.969" rx="174.693" ry="52.6804" transform="rotate(-30 605.629 316.969)" fill="url(#bi-paint3_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={1}>
          <path d="M513.918 754.939L513.565 755.521C498.127 779.842 419.19 761.078 336.289 713.214C253.387 665.351 197.669 606.372 211.012 580.843L211.34 580.246L237.68 534.623L540.258 709.316L513.918 754.939Z" fill="#FFCC4A" />
          <ellipse cx="388.969" cy="621.969" rx="174.693" ry="52.6804" transform="rotate(30 388.969 621.969)" fill="url(#bi-paint4_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={2}>
          <path d="M993.961 569.926L994.058 570.599C997.6 599.187 924.736 634.879 830.314 650.627C735.892 666.375 655.388 656.263 649.461 628.073L649.334 627.404L640.668 575.442L985.294 517.963L993.961 569.926Z" fill="#FFCC4A" />
          <ellipse cx="812.98" cy="546.702" rx="174.693" ry="52.6804" transform="rotate(-9.46896 812.98 546.702)" fill="url(#bi-paint5_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={3}>
          <path d="M550.34 930.315L550.012 929.719C536.669 904.189 592.387 845.21 675.289 797.347C758.19 749.483 837.127 730.72 852.565 755.04L852.918 755.622L879.258 801.245L576.68 975.938L550.34 930.315Z" fill="#FFCC4A" />
          <ellipse cx="727.97" cy="888.591" rx="174.693" ry="52.6804" transform="rotate(150 727.97 888.591)" fill="url(#bi-paint6_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={4}>
          <path d="M505.495 1440.72L505.241 1441.35C493.935 1467.84 413.004 1462.08 323.459 1428.23C233.914 1394.39 169.4 1345.19 178.444 1317.84L178.671 1317.2L197.295 1267.92L524.119 1391.44L505.495 1440.72Z" fill="#FFCC4A" />
          <ellipse cx="360.706" cy="1329.68" rx="174.693" ry="52.6804" transform="rotate(20.7033 360.706 1329.68)" fill="url(#bi-paint7_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={5}>
          <path d="M928.763 1393.24L928.779 1393.92C928.904 1422.73 852.32 1449.52 756.696 1453.95C661.073 1458.39 582.338 1438.79 579.797 1410.1L579.751 1409.42L577.311 1356.8L926.323 1340.61L928.763 1393.24Z" fill="#FFCC4A" />
          <ellipse cx="751.816" cy="1348.71" rx="174.693" ry="52.6804" transform="rotate(-2.6544 751.816 1348.71)" fill="url(#bi-paint8_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={6}>
          <path d="M1057.57 1355.21L1057.42 1355.87C1050.71 1383.88 969.954 1391.74 876.01 1373.35C782.067 1354.96 710.231 1317.24 714.573 1288.76L714.69 1288.09L724.809 1236.39L1067.69 1303.51L1057.57 1355.21Z" fill="#FFCC4A" />
          <ellipse cx="896.248" cy="1269.95" rx="174.693" ry="52.6804" transform="rotate(11.0747 896.248 1269.95)" fill="url(#bi-paint9_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={7}>
          <path d="M686.852 1325.03L686.796 1325.71C683.848 1354.37 604.842 1372.84 509.291 1367.05C413.74 1361.26 337.545 1333.38 338.079 1304.57L338.105 1303.89L341.293 1251.31L690.04 1272.45L686.852 1325.03Z" fill="#FFCC4A" />
          <ellipse cx="515.665" cy="1261.88" rx="174.693" ry="52.6804" transform="rotate(3.46882 515.665 1261.88)" fill="url(#bi-paint10_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={8}>
          <path d="M510.782 1197.08L510.817 1197.76C511.687 1226.55 435.822 1255.32 340.345 1262.22C244.868 1269.13 165.652 1251.58 162.37 1222.96L162.306 1222.28L158.505 1169.74L506.982 1144.53L510.782 1197.08Z" fill="#FFCC4A" />
          <ellipse cx="332.743" cy="1157.14" rx="174.693" ry="52.6804" transform="rotate(-4.1371 332.743 1157.14)" fill="url(#bi-paint11_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={9}>
          <path d="M870.791 1211.45L870.755 1212.13C868.655 1240.86 790.229 1261.66 694.549 1258.69C598.868 1255.73 521.882 1230.11 521.566 1201.31L521.572 1200.63L523.205 1147.97L872.424 1158.8L870.791 1211.45Z" fill="#FFCC4A" />
          <ellipse cx="697.813" cy="1153.38" rx="174.693" ry="52.6804" transform="rotate(1.77611 697.813 1153.38)" fill="url(#bi-paint12_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={10}>
          <path d="M1057.81 1171.37L1057.72 1172.04C1053.42 1200.53 973.631 1215.24 878.461 1204.94C783.291 1194.63 708.499 1163.18 710.396 1134.43L710.454 1133.76L716.125 1081.38L1063.48 1118.99L1057.81 1171.37Z" fill="#FFCC4A" />
          <ellipse cx="889.803" cy="1100.19" rx="174.693" ry="52.6804" transform="rotate(6.17996 889.803 1100.19)" fill="url(#bi-paint13_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={11}>
          <path d="M660.811 1139.37L660.723 1140.04C656.422 1168.53 576.631 1183.24 481.461 1172.94C386.291 1162.63 311.499 1131.18 313.396 1102.43L313.454 1101.76L319.125 1049.38L666.482 1086.99L660.811 1139.37Z" fill="#FFCC4A" />
          <ellipse cx="492.803" cy="1068.19" rx="174.693" ry="52.6804" transform="rotate(6.17996 492.803 1068.19)" fill="url(#bi-paint14_radial_0_20)" />
        </g>
        <g className="bi-coin" data-coin={12}>
          <path d="M467.68 -121.378L468.033 -121.96C483.47 -146.28 562.407 -127.516 645.308 -79.653C728.21 -31.7898 783.928 27.1894 770.585 52.7189L770.257 53.3157L743.917 98.9385L441.339 -75.7549L467.68 -121.378Z" fill="#FFCC4A" />
          <ellipse cx="592.629" cy="11.5923" rx="174.693" ry="52.6804" transform="rotate(-150 592.629 11.5923)" fill="url(#bi-paint15_radial_0_20)" />
        </g>
        </g>
      </g>
      <defs>
      <filter id="bi-filter0_n_0_20" x="0" y="0" width="1238.5" height="1601.16" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feFlood floodOpacity="0" result="BackgroundImageFix" />
        <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
        <feTurbulence type="fractalNoise" baseFrequency="2 2" stitchTiles="stitch" numOctaves="3" result="noise" seed="1056" />
        <feColorMatrix in="noise" type="luminanceToAlpha" result="alphaNoise" />
        <feComponentTransfer in="alphaNoise" result="coloredNoise1">
          <feFuncA type="discrete" tableValues="1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 " />
        </feComponentTransfer>
        <feComposite operator="in" in2="shape" in="coloredNoise1" result="noise1Clipped" />
        <feFlood floodColor="rgba(127, 127, 127, 0.05)" result="color1Flood" />
        <feComposite operator="in" in2="noise1Clipped" in="color1Flood" result="color1" />
        <feMerge result="effect1_noise_0_20">
          <feMergeNode in="shape" />
          <feMergeNode in="color1" />
        </feMerge>
      </filter>
      <radialGradient id="bi-paint0_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(619 801) rotate(90) scale(800 1019.9)">
        <stop stopColor="#5DEAD5" />
        <stop offset="1" stopColor="#D1F2F1" />
      </radialGradient>
      <radialGradient id="bi-paint1_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(619 801) rotate(90) scale(681.637 568.791)">
        <stop stopColor="white" stopOpacity="0" />
        <stop offset="1" stopColor="#006AFF" />
      </radialGradient>
      <radialGradient id="bi-paint2_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(619 1483) rotate(-90) scale(898 1374.88)">
        <stop stopColor="#FFE3DA" />
        <stop offset="0.557692" stopColor="#FEEFFF" />
        <stop offset="1" stopColor="white" />
      </radialGradient>
      <radialGradient id="bi-paint3_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(605.629 316.969) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint4_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(388.969 621.969) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint5_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(812.98 546.702) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint6_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(727.97 888.591) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint7_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(360.706 1329.68) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint8_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(751.816 1348.71) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint9_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(896.248 1269.95) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint10_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(515.665 1261.88) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint11_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(332.743 1157.14) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint12_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(697.813 1153.38) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint13_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(889.803 1100.19) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint14_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(492.803 1068.19) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <radialGradient id="bi-paint15_radial_0_20" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(592.629 11.5923) scale(174.693 52.6804)">
        <stop stopColor="#FFDE23" />
        <stop offset="1" stopColor="#FFD967" />
      </radialGradient>
      <clipPath id="bi-clip0_0_20">
        <rect width="1238.5" height="1601.16" fill="white" />
      </clipPath>
      </defs>
    </svg>
  );
}

// 기구 약식 그림. 사진이나 외부 그림을 쓰지 않고 직접 그린 선 그림이다.
// 손잡이는 왼쪽, 작업 끝은 오른쪽. 실물 비율과 다를 수 있어 화면에 "약식 그림"이라고 밝힌다.

const M = 'fill="#e3e9e5"'; // 금속 면
const W = 'fill="#ffffff"';
const D = 'fill="currentColor"';
const RED = 'stroke="#b3392f"';
const THIN = 'stroke-width="1.2"';

const bar = (x, w, y = 20, h = 7) => `<rect x="${x}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" ${M}/>`;
const grip = (x, n, y = 20, h = 7, gap = 3) =>
  Array.from({ length: n }, (_, i) => `<path d="M${x + i * gap} ${y - h / 2 + 1.8}v${h - 3.6}" stroke-width="1"/>`).join("");
const pear = `<path d="M4 20C4 12 14 11 24 13L40 16.5V23.5L24 27C14 29 4 28 4 20Z" ${M}/>`;
const forcepsHandles = `<path d="M6 9C30 7 44 13 57 19" stroke-width="3.2"/><path d="M6 31C30 33 44 27 57 21" stroke-width="3.2"/><circle cx="58" cy="20" r="3" ${M}/>`;
const rings = `<circle cx="9" cy="11" r="5"/><circle cx="9" cy="29" r="5"/><path d="M14 12.5L60 21M14 27.5L60 19"/><circle cx="61" cy="20" r="2.4" ${M}/>`;
const handpiece = `<path d="M0 20H5"/><path d="M5 14.5H48L62 17V23L48 25.5H5Z" ${M}/><path d="M17 14.5V25.5M41 14.5V25.5" stroke-width="1"/>`;

const ICONS = {
  // 검진·개구
  mirror_probe:
    `${bar(4, 44, 12, 5)}<path d="M48 12L60 10.5"/><circle cx="68" cy="10" r="7" ${W}/><path d="M64 8.5l4 -3" ${THIN}/>` +
    `${bar(4, 44, 29, 5)}<path d="M48 29H72q7 0 8 7"/>`,
  mouth_prop:
    `<path d="M22 31L30 9H62L72 31Z" ${M}/><path d="M32.5 14H61M30.5 20H65M28 26H69" stroke-width="1"/><path d="M72 31q9 7 18 -1" stroke-dasharray="1.5 3"/>`,
  throat_screen:
    `<rect x="24" y="8" width="38" height="24" rx="4" ${W}/><path d="M32 8V32M40 8V32M48 8V32M56 8V32M24 16H62M24 24H62" stroke-width="0.8"/><path d="M62 20q10 -8 16 0t14 -2" ${THIN} stroke-dasharray="3 2.5"/>`,

  // 견인
  weider_retractor:
    `<path d="M6 20H40"/><path d="M6 20q-3 -5 2 -6" /><path d="M40 20C48 4 80 4 90 20C80 36 48 36 40 20Z" ${M}/><path d="M54 20H80" stroke-width="1"/>`,
  minnesota_retractor:
    `<path d="M6 16H54C63 16 65 8 75 8H89V30H75C65 30 63 24 54 24H6Z" ${M}/><path d="M54 16V24M82 8V30" stroke-width="1"/>`,
  rake_retractor:
    `${bar(4, 40)}${grip(12, 8)}<path d="M44 20H70M70 8V32"/><path d="M70 9H82q5 0 5 5M70 20H82q5 0 5 5M70 31H82q5 0 5 -5"/>`,
  austin_retractor:
    `<path d="M6 9H66V32H56V17H6Z" ${M}/><path d="M56 17V9" stroke-width="1"/><path d="M58.5 32l2.5 -5l2.5 5" stroke-width="1.4"/>`,
  laster_retractor:
    `${bar(4, 36)}${grip(12, 7)}<path d="M40 20H52"/><path d="M52 20C58 7 82 5 90 14C93 20 90 29 83 31C72 34 58 31 52 20Z" ${M}/><path d="M63 19H81" stroke-width="1"/>`,

  // 마취·절개
  la_syringe:
    `<circle cx="8" cy="20" r="5"/><path d="M13 20H24M24 11V29"/><rect x="24" y="15" width="38" height="10" rx="2" ${M}/><rect x="30" y="17.6" width="26" height="4.8" rx="1" ${W} stroke-width="1"/><rect x="62" y="17" width="6" height="6" ${M}/><path d="M68 20H93" ${THIN}/>`,
  scalpel_15:
    `<path d="M4 16.5H57L63 20L57 23.5H4Z" ${M}/>${grip(12, 9, 20, 7)}<path d="M61 20L65 15.5H79C89 15.5 91 22.5 84 25.5H65Z" ${W}/><path d="M68 20H78" stroke-width="1"/>`,

  // 판막 거상
  howarth_periosteal:
    `${bar(26, 44)}${grip(34, 10)}<path d="M26 20H18"/><ellipse cx="10" cy="20" rx="8" ry="4.5" ${M}/><path d="M70 20H80q8 0 10 -9"/><path d="M83 18.5l2 2M85.5 16.5l2 2M87.5 14l2 2" stroke-width="1"/>`,
  ward_periosteal:
    `${bar(4, 44)}${grip(12, 10)}<path d="M48 20H68"/><ellipse cx="79" cy="20" rx="11" ry="6.5" ${M}/><path d="M72 20q7 4 14 0" stroke-width="1"/>`,
  molt9_periosteal:
    `${bar(28, 40)}${grip(36, 9)}<path d="M28 20H20"/><path d="M20 14.5L4 20L20 25.5Z" ${M}/><path d="M68 20H74"/><ellipse cx="83" cy="20" rx="9" ry="6" ${M}/>`,

  // 골 삭제·분할
  handpiece_round: `${handpiece}<path d="M62 20H80" ${THIN}/><circle cx="84" cy="20" r="4.2" ${D}/>`,
  handpiece_fissure: `${handpiece}<path d="M62 20H78" ${THIN}/><path d="M78 17L91 18.6V21.4L78 23Z" ${D}/>`,
  air_turbine:
    `<g transform="rotate(-11 30 24)">${bar(2, 54, 24, 9)}<path d="M14 19.5V28.5M44 19.5V28.5" stroke-width="1"/></g>` +
    `<rect x="55" y="5" width="13" height="12" rx="3.5" ${M}/><path d="M61.5 17V29" ${THIN}/><path d="M72 9h8M72 14l8 3M70 21l7 6" ${RED} stroke-width="1.6"/>`,

  // 세척·흡인
  saline_syringe:
    `<path d="M5 13V27M5 20H16"/><rect x="16" y="13" width="42" height="14" rx="2" ${M}/><path d="M26 13v4M34 13v4M42 13v4M50 13v4" stroke-width="1"/><rect x="58" y="17.5" width="6" height="5" ${M}/><path d="M64 20H80q6 0 8 6"/><circle cx="89" cy="31" r="1.4" ${D}/><circle cx="85" cy="35" r="1.1" ${D}/>`,
  frazier_suction:
    `${bar(5, 28, 12, 7)}<circle cx="20" cy="12" r="1.6" ${W} stroke-width="1"/><path d="M0 12H5"/><path d="M33 12H54L89 29" stroke-width="2.6"/>`,
  yankauer_suction:
    `${bar(3, 34, 13, 10)}<path d="M10 8v10M16 8v10M22 8v10M28 8v10" stroke-width="1"/><path d="M37 13H56C71 13 80 21 86 30" stroke-width="5.5"/><path d="M37 13H56C71 13 80 21 86 30" stroke="#e3e9e5" stroke-width="2.6"/><circle cx="87" cy="31" r="4" ${M}/>`,

  // 엘리베이터
  periotome_luxator: `${bar(4, 40, 20, 6)}${grip(12, 8, 20, 6)}<path d="M44 20H62"/><path d="M62 17.6L91 19.4V20.6L62 22.4Z" ${M}/>`,
  coupland_elevator: `${pear}<path d="M40 20H68"/><path d="M68 15.5H86q5 4.5 0 9H68Z" ${M}/><path d="M71 20H85" stroke-width="1"/>`,
  cryer_elevator: `${pear}<path d="M40 20H72"/><path d="M70 17.5L82 11L91 33L75 23.5Z" ${M}/>`,
  warwick_james: `<rect x="5" y="13" width="27" height="14" rx="4" ${M}/><path d="M12 17v6M18 17v6M24 17v6" stroke-width="1"/><path d="M32 20H68q12 0 17 10" stroke-width="2.6"/>`,
  potts_elevator: `<rect x="5" y="4" width="9" height="32" rx="4.5" ${M}/><path d="M14 20H70L80 20"/><path d="M78 20L89 9L93 13L84 23Z" ${M}/>`,
  root_tip_elevator: `${bar(4, 44, 20, 6)}${grip(12, 10, 20, 6)}<path d="M48 20H74L84 11H92" stroke-width="1.5"/>`,

  // 겸자
  cowhorn_forceps: `${forcepsHandles}<path d="M60 18C70 5 86 7 89 18.5M60 22C70 35 86 33 89 21.5" stroke-width="3"/>`,
  lower_molar_forceps: `${forcepsHandles}<path d="M60 18H74q4 0 4 4V35M60 22H68q2 0 2 2V35" stroke-width="3"/>`,
  upper_root_forceps: `${forcepsHandles}<path d="M60 18H68L74 10H93M60 22H70L76 15H93" stroke-width="2.8"/>`,
  bird_beak_forceps: `${forcepsHandles}<path d="M60 18L82 15.5L93 20L82 24.5L60 22" stroke-width="2.8"/>`,

  // 뼈 정리
  bone_rongeur: `${forcepsHandles}<path d="M26 13.5q9 6.5 0 13" ${THIN}/><path d="M60 16.5H80L88 20L80 23.5H60Z" ${M}/><path d="M66 20H86" stroke-width="1"/>`,
  bone_file: `${bar(4, 44)}${grip(12, 10)}<path d="M48 20H64"/><rect x="64" y="15.5" width="27" height="9" rx="2" ${M}/><path d="M68 15.5v9M72 15.5v9M76 15.5v9M80 15.5v9M84 15.5v9M88 15.5v9" stroke-width="1"/>`,
  surgical_curette: `${bar(26, 44)}${grip(34, 10)}<path d="M26 20H15"/><circle cx="10" cy="17.5" r="4.2" ${M}/><path d="M70 20H81"/><circle cx="86" cy="22.5" r="4.2" ${M}/>`,

  // 봉합
  needle_holder: `${rings}<path d="M22 16v8" stroke-width="1.4"/><path d="M63 17.5H83q3.5 2.5 0 5H63Z" ${M}/><path d="M68 17.5v5M72 17.5v5M76 17.5v5M80 17.5v5" stroke-width="0.9"/>`,
  resorbable_suture: `<path d="M17 30A17 17 0 0 1 51 30" stroke-width="2.6"/><path d="M17 30l-1.5 -6" stroke-width="1.6"/><path d="M51 30C59 40 64 8 73 17S84 32 93 12" stroke="#6b4fa0" ${THIN}/>`,
  tissue_forceps: `<path d="M5 20C30 11 62 11 91 18.6M5 20C30 29 62 29 91 21.4" stroke-width="2.8"/><path d="M40 13.5v3M45 13.2v3M50 13.1v3M40 23.5v3M45 23.8v3M50 23.9v3" stroke-width="1"/>`,
  suture_scissors: `${rings}<path d="M62 18L93 12.5L67 22.5Z" ${M}/><path d="M62 22L93 27.5L67 17.5Z" ${M}/>`,

  // 지혈
  gauze: `<rect x="28" y="6" width="40" height="28" rx="3" ${W}/><path d="M36 6V34M44 6V34M52 6V34M60 6V34M28 13H68M28 20H68M28 27H68" stroke-width="0.8"/>`,
  gelatin_sponge: `<path d="M30 13L40 6H70L60 13Z" ${W}/><path d="M60 13L70 6V27L60 34Z" ${M}/><rect x="30" y="13" width="30" height="21" ${W}/><circle cx="38" cy="20" r="1.3" ${D}/><circle cx="47" cy="27" r="1.3" ${D}/><circle cx="52" cy="18" r="1.1" ${D}/><circle cx="40" cy="29" r="1" ${D}/>`,
  collagen_membrane: `<path d="M22 9H72V25q0 7 -7 7H22Z" ${W}/><path d="M72 25q-7 0 -7 7" /><path d="M29 15H65M29 20H65M29 25H58" stroke-width="0.8" stroke-dasharray="2 2"/>`,
  cautery: `<path d="M5 20q-5 0 -5 8"/>${bar(5, 54, 20, 9)}<rect x="28" y="16.5" width="9" height="3" rx="1.5" ${D} stroke="none"/><path d="M59 20H77" ${THIN}/><circle cx="79" cy="20" r="2" ${D}/><path d="M88 9l-3.5 5.5h5L86 20" ${RED} stroke-width="1.6"/>`,

  // 복강경 담낭절제술 기구 (긴 축 + 손잡이)
  scalpel_11:
    `<path d="M4 16.5H57L63 20L57 23.5H4Z" ${M}/>${grip(12, 9, 20, 7)}<path d="M61 20L64 16H74L90 20L64 24Z" ${W}/>`,
  veress_needle:
    `<rect x="4" y="14" width="22" height="12" rx="4" ${M}/><path d="M10 14v12M16 14v12" stroke-width="1"/><path d="M26 20H86" ${THIN}/><path d="M86 18.5L93 20L86 21.5Z" ${D}/><path d="M22 14V8h6" stroke-width="1.4"/>`,
  optical_trocar:
    `<rect x="4" y="11" width="20" height="18" rx="5" ${M}/><path d="M24 15H74L84 20L74 25H24Z" ${W}/><path d="M74 15.5L84 20L74 24.5" stroke-width="1.4"/><circle cx="14" cy="20" r="3.5" ${D}/>`,
  laparoscope:
    `<rect x="4" y="13" width="18" height="14" rx="3" ${M}/><path d="M22 20H88" stroke-width="3.4"/><circle cx="90" cy="20" r="2.2" ${D}/><path d="M12 13V6q0 -3 4 -3h12" stroke-width="1.6"/><path d="M12 27v6" stroke-width="1.6"/>`,
  co2_tubing:
    `<path d="M6 30C20 4 34 36 48 14S74 6 82 20" stroke-width="3.2"/><rect x="80" y="15" width="12" height="10" rx="2" ${M}/><rect x="2" y="27" width="10" height="8" rx="2" ${M}/>`,
  trocar_5:
    `<rect x="6" y="12" width="20" height="16" rx="5" ${M}/><path d="M26 16H78L84 20L78 24H26Z" ${W}/><path d="M14 12V6h8" stroke-width="1.4"/>`,
  trocar_10:
    `<rect x="4" y="9" width="26" height="22" rx="6" ${M}/><path d="M30 13H76L86 20L76 27H30Z" ${W}/><path d="M14 9V3h10" stroke-width="1.4"/>`,
  atraumatic_grasper:
    `${`<path d="M4 14L14 18V24L8 33" stroke-width="2.6"/><path d="M14 18L22 12" stroke-width="2.6"/><rect x="12" y="17" width="14" height="7" rx="3" ${M}/>`}<path d="M26 20H82" stroke-width="2.4"/><path d="M82 20q6 -5 11 -3M82 20q6 5 11 3" stroke-width="1.6"/><path d="M84 17.5h7M84 22.5h7" stroke-width="0.8"/>`,
  maryland_dissector:
    `${`<path d="M4 14L14 18V24L8 33" stroke-width="2.6"/><path d="M14 18L22 12" stroke-width="2.6"/><rect x="12" y="17" width="14" height="7" rx="3" ${M}/>`}<path d="M26 20H80" stroke-width="2.4"/><path d="M80 20q8 -6 13 -10M80 20q8 -2 13 -8" stroke-width="1.6"/>`,
  clip_applier:
    `${`<path d="M4 14L14 18V24L8 33" stroke-width="2.6"/><path d="M14 18L22 12" stroke-width="2.6"/><rect x="12" y="17" width="14" height="7" rx="3" ${M}/>`}<path d="M26 20H80" stroke-width="3"/><path d="M80 17L92 15V25L80 23Z" ${M}/><path d="M86 15v10" stroke="#b3392f" stroke-width="1.6"/>`,
  lap_scissors:
    `${`<path d="M4 14L14 18V24L8 33" stroke-width="2.6"/><path d="M14 18L22 12" stroke-width="2.6"/><rect x="12" y="17" width="14" height="7" rx="3" ${M}/>`}<path d="M26 20H80" stroke-width="2.4"/><path d="M80 20Q88 14 94 15M80 20Q88 22 94 19" stroke-width="1.6"/>`,
  hook_cautery:
    `<rect x="4" y="15" width="22" height="10" rx="4" ${M}/><path d="M26 20H84" stroke-width="2.4"/><path d="M84 20V13h6" stroke-width="2"/><path d="M4 20H0" stroke-width="1.6"/><circle cx="15" cy="20" r="1.6" ${D}/>`,
  harmonic_scalpel:
    `<rect x="4" y="12" width="20" height="16" rx="5" ${M}/><path d="M24 20H80" stroke-width="3"/><path d="M80 18L93 16L93 18L80 22Z" ${M}/><path d="M86 23q3 2 7 -1" ${RED} stroke-width="1.4"/><path d="M14 12V6" stroke-width="1.4"/>`,
  retrieval_pouch:
    `<path d="M8 20H44" stroke-width="2.4"/><path d="M44 12Q74 4 88 20Q74 36 44 28Z" ${W}/><path d="M44 12V28" stroke-width="1.6"/><path d="M54 16q14 4 0 8" stroke-width="1" stroke-dasharray="2 2"/>`,
  absorbable_suture: `<path d="M17 30A17 17 0 0 1 51 30" stroke-width="2.6"/><path d="M17 30l-1.5 -6" stroke-width="1.6"/><path d="M51 30C59 40 64 8 73 17S84 32 93 12" stroke="#6b4fa0" ${THIN}/>`,
  // 개복 전환 세트
  open_retractor:
    `<path d="M4 20H52" stroke-width="3"/><rect x="4" y="15" width="16" height="10" rx="4" ${M}/><path d="M52 20V8q0 -3 3 -3h18q3 0 3 3v24" ${M}/><path d="M60 5v28M68 5v28" stroke-width="0.9"/>`,
  lap_sponge:
    `<rect x="16" y="4" width="62" height="32" rx="3" ${W}/><path d="M26 4V36M36 4V36M46 4V36M56 4V36M66 4V36M16 12H78M16 20H78M16 28H78" stroke-width="0.7"/><path d="M78 30q8 0 12 -8" stroke="#2f7d6b" stroke-width="2"/><circle cx="90" cy="21" r="2.6" fill="#2f7d6b" stroke="none"/>`,
  kittner:
    `${rings}<path d="M61 20H78" stroke-width="1.8"/><ellipse cx="84" cy="20" rx="7" ry="5.5" ${W}/><path d="M80 17.5l7 5M80 22.5l7 -5" stroke-width="0.7"/>`,
  long_cautery:
    `<rect x="4" y="14" width="30" height="12" rx="5" ${M}/><path d="M12 14v-3h6v3M22 14v-3h6v3" stroke-width="1.2"/><path d="M34 20H90" stroke-width="1.8"/><path d="M90 18.5L94 20L90 21.5Z" ${D}/><path d="M4 20H0" stroke-width="1.6"/>`,
  _default: `<rect x="20" y="14" width="56" height="12" rx="6" ${M}/>`,
};

export function iconSvg(id, cls = "ico") {
  const body = ICONS[id] ?? ICONS._default;
  return `<svg class="${cls}" viewBox="0 0 96 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

export function hasIcon(id) {
  return Object.prototype.hasOwnProperty.call(ICONS, id);
}

// Eleven elements. Each beats two and loses to two; hitting a target that still carries another element sets off a reaction.
const e = (id, name, main, hot, deep, beats, status, about) => ({ id, name, main, hot, deep, beats, status, about });
export const ELEMENTS = [
  e('fire', 'Hỏa', 0xff5a14, 0xffd36a, 0x7a1404, ['wood', 'ice'], 'Cháy', 'Đốt cháy, mất máu dần'),
  e('water', 'Thủy', 0x1f8dff, 0xa6ecff, 0x0a2f86, ['fire', 'earth'], 'Ướt', 'Làm ướt, chậm lại, dẫn điện'),
  e('volt', 'Lôi', 0xffd21c, 0xfffbd0, 0x6a3bff, ['water', 'metal'], 'Giật', 'Giật khựng, sét nhảy sang con bên cạnh'),
  e('ice', 'Băng', 0x7fe0ff, 0xf2fdff, 0x2a62c8, ['wind', 'water'], 'Lạnh', 'Lạnh dần, đủ bốn lần thì đóng băng'),
  e('poison', 'Độc', 0x8ee01e, 0xe9ff8a, 0x3a5a08, ['metal', 'wood'], 'Độc', 'Độc chồng năm lần, giảm hồi máu'),
  e('metal', 'Kim', 0xb9c8d8, 0xffffff, 0x46566c, ['light', 'ice'], 'Vỡ giáp', 'Xé giáp, chảy máu'),
  e('earth', 'Thổ', 0xc98a3c, 0xffdf9c, 0x5a3414, ['volt', 'wind'], 'Nặng', 'Đòn chiêu làm khựng, chân nặng như đá'),
  e('wind', 'Phong', 0x5ff0c0, 0xeafff6, 0x1a7a72, ['fire', 'poison'], 'Hất', 'Hất bay, bạn chạy nhanh hơn'),
  e('wood', 'Mộc', 0x3fc94a, 0xe2ff9a, 0x14581e, ['earth', 'dark'], 'Trói', 'Rễ trói chân, hút máu'),
  e('dark', 'Ám', 0x9a3bff, 0xff7af0, 0x1a0636, ['light', 'volt'], 'Mù', 'Che mắt, đối thủ yếu đi, hút máu'),
  e('light', 'Quang', 0xffe48a, 0xffffff, 0xd08a1c, ['dark', 'poison'], 'Lóa', 'Làm lóa, đòn sau đau hơn, bạn hồi máu'),
  // looks only: these have no place in the wheel above
  e('blood', 'Huyết', 0xd9142b, 0xff9a86, 0x3c0208, [], '', ''),
  e('bone', 'Cốt', 0xe2d3ae, 0xfffbe8, 0x5c4a32, [], '', ''),
  e('sand', 'Sa', 0xe0a94a, 0xfff0c0, 0x6a4316, [], '', ''),
  e('star', 'Tinh', 0x6a7bff, 0xf2f4ff, 0x140a52, [], '', ''),
  e('amber', 'Phách', 0xffa21f, 0xfff0a8, 0x6a2c02, [], '', ''),
  e('magma', 'Nham', 0xff4a10, 0xfff07a, 0x2a0a06, [], '', ''),
  e('shock', 'Chấn', 0xff4fa0, 0xffe2f0, 0x4a0628, [], '', ''),
  e('dawn', 'Bình minh', 0xffab90, 0xfff4e0, 0x8a3a3a, [], '', ''),
  e('jade', 'Ngọc', 0x1fbf8a, 0xd8ffe6, 0x064a3a, [], '', ''),
];
export const EL = Object.fromEntries(ELEMENTS.map((x, i) => [x.id, i]));
const N = ELEMENTS.length, STRONG = ELEMENTS.map((x) => x.beats.map((b) => EL[b]));
/** damage multiplier (light and dark are each other's bane) of element a against a body of element b */
export const versus = (a, b) => (a < 0 || b < 0 ? 1 : a === b ? .8 : STRONG[a].includes(b) ? 1.5 : STRONG[b].includes(a) ? .7 : 1);
const R = {}, rx = (a, b, name, o) => { R[EL[a] * N + EL[b]] = R[EL[b] * N + EL[a]] = { name, a: EL[a], b: EL[b], ...o }; };
rx('fire', 'water', 'Bốc hơi', { mul: 1.6, r: 4 }); rx('fire', 'ice', 'Tan chảy', { mul: 1.7 }); rx('fire', 'poison', 'Nổ độc', { mul: 1.1, r: 7, area: .9 }); rx('fire', 'wind', 'Bão lửa', { mul: 1.1, r: 8, area: .7, burn: 1 });
rx('fire', 'wood', 'Cháy rừng', { mul: 1.2, r: 6, burn: 2 }); rx('fire', 'metal', 'Nung chảy', { mul: 1.3, sunder: 6 }); rx('fire', 'earth', 'Dung nham', { mul: 1.1, r: 5, zone: 4 });
rx('water', 'volt', 'Dẫn điện', { mul: 1.3, chain: 5 }); rx('water', 'ice', 'Đóng băng', { mul: 1.1, freeze: 1.5 }); rx('water', 'wood', 'Sinh sôi', { mul: 1.1, heal: .08, root: 1.2 }); rx('water', 'earth', 'Bùn lầy', { mul: 1.1, r: 6, zone: 4, root: .6 });
rx('volt', 'metal', 'Từ trường', { mul: 1.3, r: 10, area: .5, pull: 1 }); rx('volt', 'ice', 'Siêu dẫn', { mul: 1.3, r: 6, area: .6, sunder: 5 }); rx('volt', 'dark', 'Sét đen', { mul: 1.5, stun: .6 });
rx('ice', 'wind', 'Bão tuyết', { mul: 1.1, r: 9, area: .7 }); rx('ice', 'metal', 'Vỡ vụn', { mul: 1.7 }); rx('poison', 'wind', 'Khói độc', { mul: 1.1, r: 9, area: .4, zone: 4 }); rx('poison', 'wood', 'Ký sinh', { mul: 1.2, heal: .1 }); rx('poison', 'water', 'Đầm độc', { mul: 1.1, r: 6, zone: 5 });
rx('metal', 'earth', 'Địa chấn', { mul: 1.2, r: 7, area: .6, stun: .7 }); rx('earth', 'wind', 'Bão cát', { mul: 1.1, r: 9, area: .6 }); rx('light', 'dark', 'Nhật thực', { mul: 1.8, r: 9, area: 1 }); rx('light', 'wood', 'Nảy mầm', { mul: 1.1, heal: .12 }); rx('light', 'volt', 'Chớp trắng', { mul: 1.4, stun: .5, r: 6, area: .5 }); rx('light', 'ice', 'Cầu vồng', { mul: 1.4, heal: .05 }); rx('dark', 'poison', 'Tử khí', { mul: 1.4, r: 6, area: .5 });
export const reaction = (a, b) => (a < 0 || b < 0 || a === b ? null : R[a * N + b] || { name: 'Cộng hưởng', a, b, mul: 1.25 });
export const REACTIONS = Object.values(R);
// status bits sent with every animal: one per element, then buffs
export const S = { FIRE: 1, WATER: 2, VOLT: 4, ICE: 8, POISON: 16, METAL: 32, EARTH: 64, WIND: 128, WOOD: 256, DARK: 512, LIGHT: 1024, FROZEN: 2048, RAGE: 4096, WARD: 8192, HIDE: 16384, BURROW: 32768, GHOST: 65536, HASTE: 131072, REFLECT: 262144, BIG: 524288, DUAL: 1048576, THORN: 2097152, BOSS: 4194304 };

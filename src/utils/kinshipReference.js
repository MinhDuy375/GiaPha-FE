// Bảng danh xưng tham khảo (miền Bắc), khớp với cách gọi mà KinshipCalculator (BE) trả về.
// Mỗi dòng: term = tên gọi, relation = người đó là ai so với "tôi", call = "tôi" xưng là gì, note = mô tả thêm.

export const KINSHIP_GROUPS = [
  { value: 'ancestors', label: 'Bề trên trực hệ' },
  { value: 'descendants', label: 'Con cháu trực hệ' },
  { value: 'siblings', label: 'Anh chị em' },
  { value: 'paternal', label: 'Họ nội' },
  { value: 'maternal', label: 'Họ ngoại' },
  { value: 'marriage', label: 'Qua hôn nhân' },
];

export const KINSHIP_REFERENCE = [
  // Bề trên trực hệ
  { group: 'ancestors', generation: '+1', term: 'Bố / Cha, Mẹ', relation: 'Người sinh ra mình', call: 'Con', note: 'Đời trên liền kề.' },
  { group: 'ancestors', generation: '+2', term: 'Ông nội, Bà nội', relation: 'Bố, mẹ của bố', call: 'Cháu (nội)', note: '' },
  { group: 'ancestors', generation: '+2', term: 'Ông ngoại, Bà ngoại', relation: 'Bố, mẹ của mẹ', call: 'Cháu (ngoại)', note: '' },
  { group: 'ancestors', generation: '+3', term: 'Cụ (Cụ ông, Cụ bà)', relation: 'Bố, mẹ của ông bà', call: 'Chắt', note: 'Còn gọi là ông cố, bà cố (miền Nam).' },
  { group: 'ancestors', generation: '+4', term: 'Kỵ', relation: 'Bố, mẹ của cụ', call: 'Chít', note: 'Còn gọi là ông sơ, bà sơ ở một số vùng.' },
  { group: 'ancestors', generation: '+5', term: 'Sơ', relation: 'Bố, mẹ của kỵ', call: 'Chút', note: '' },
  { group: 'ancestors', generation: '+6', term: 'Tiệm', relation: 'Bố, mẹ của sơ', call: 'Chét', note: '' },
  { group: 'ancestors', generation: '+7', term: 'Tiểu', relation: 'Bố, mẹ của tiệm', call: 'Chót', note: '' },
  { group: 'ancestors', generation: '+8', term: 'Di', relation: 'Bố, mẹ của tiểu', call: 'Chẹt', note: '' },
  { group: 'ancestors', generation: '+9', term: 'Diễn', relation: 'Bố, mẹ của di', call: 'Cháu đời 9', note: 'Từ đời thứ 10 trở lên gọi chung là "Tổ đời N".' },

  // Con cháu trực hệ
  { group: 'descendants', generation: '−1', term: 'Con (con trai, con gái)', relation: 'Người do mình sinh ra', call: 'Bố / Mẹ', note: '' },
  { group: 'descendants', generation: '−2', term: 'Cháu', relation: 'Con của con', call: 'Ông / Bà', note: 'Cháu nội (con của con trai), cháu ngoại (con của con gái).' },
  { group: 'descendants', generation: '−3', term: 'Chắt', relation: 'Con của cháu', call: 'Cụ', note: '' },
  { group: 'descendants', generation: '−4', term: 'Chít', relation: 'Con của chắt', call: 'Kỵ', note: '' },
  { group: 'descendants', generation: '−5', term: 'Chút', relation: 'Con của chít', call: 'Sơ', note: '' },
  { group: 'descendants', generation: '−6', term: 'Chét', relation: 'Con của chút', call: 'Tiệm', note: '' },
  { group: 'descendants', generation: '−7', term: 'Chót', relation: 'Con của chét', call: 'Tiểu', note: '' },
  { group: 'descendants', generation: '−8', term: 'Chẹt', relation: 'Con của chót', call: 'Di', note: 'Từ đời thứ 9 trở xuống gọi chung là "Cháu đời N".' },

  // Anh chị em
  { group: 'siblings', generation: '0', term: 'Anh, Chị', relation: 'Anh chị em ruột sinh trước mình', call: 'Em', note: 'Thứ bậc dựa vào thứ tự sinh hoặc năm sinh.' },
  { group: 'siblings', generation: '0', term: 'Em trai, Em gái', relation: 'Anh chị em ruột sinh sau mình', call: 'Anh / Chị', note: '' },
  { group: 'siblings', generation: '0', term: 'Anh/Chị/Em cùng cha (hoặc cùng mẹ)', relation: 'Chỉ chung bố hoặc chỉ chung mẹ', call: 'Anh / Chị / Em', note: 'Anh chị em cùng cha khác mẹ, cùng mẹ khác cha.' },
  { group: 'siblings', generation: '0', term: 'Anh họ, Chị họ, Em họ', relation: 'Con của bác, chú, cô, cậu, dì', call: 'Em / Anh / Chị', note: 'Thứ bậc theo vai của bố mẹ hai bên (con nhà bác là anh chị dù ít tuổi hơn).' },
  { group: 'siblings', generation: '0', term: 'Anh/Chị/Em họ bậc N', relation: 'Chung tổ tiên từ đời cụ, kỵ… trở lên', call: 'Anh / Chị / Em', note: 'Bậc 2 là chung cụ, bậc 3 là chung kỵ…' },

  // Họ nội
  { group: 'paternal', generation: '+1', term: 'Bác (bác trai, bác gái)', relation: 'Anh, chị của bố', call: 'Cháu', note: 'Vợ của bác trai cũng gọi là bác (bác gái).' },
  { group: 'paternal', generation: '+1', term: 'Chú', relation: 'Em trai của bố', call: 'Cháu', note: '' },
  { group: 'paternal', generation: '+1', term: 'Thím', relation: 'Vợ của chú', call: 'Cháu', note: '' },
  { group: 'paternal', generation: '+1', term: 'Cô', relation: 'Em gái của bố', call: 'Cháu', note: 'Một số vùng gọi cả chị gái của bố là cô.' },
  { group: 'paternal', generation: '+1', term: 'Dượng (chú)', relation: 'Chồng của cô', call: 'Cháu', note: 'Có nơi gọi là chú.' },
  { group: 'paternal', generation: '+2', term: 'Ông bác, Ông chú, Bà cô (bên nội)', relation: 'Anh chị em của ông bà nội', call: 'Cháu', note: '' },
  { group: 'paternal', generation: '−1', term: 'Cháu (bên nội)', relation: 'Con của anh chị em ruột', call: 'Bác / Chú / Cô', note: 'Mình là bác nếu là anh chị của bố/mẹ cháu.' },

  // Họ ngoại
  { group: 'maternal', generation: '+1', term: 'Bác (bên ngoại)', relation: 'Anh, chị của mẹ', call: 'Cháu', note: '' },
  { group: 'maternal', generation: '+1', term: 'Cậu', relation: 'Em trai của mẹ', call: 'Cháu', note: '' },
  { group: 'maternal', generation: '+1', term: 'Mợ', relation: 'Vợ của cậu', call: 'Cháu', note: '' },
  { group: 'maternal', generation: '+1', term: 'Dì', relation: 'Em gái của mẹ', call: 'Cháu', note: '' },
  { group: 'maternal', generation: '+1', term: 'Dượng (chú)', relation: 'Chồng của dì', call: 'Cháu', note: '' },
  { group: 'maternal', generation: '+2', term: 'Ông bác, Ông cậu, Bà dì (bên ngoại)', relation: 'Anh chị em của ông bà ngoại', call: 'Cháu', note: '' },
  { group: 'maternal', generation: '−1', term: 'Cháu (bên ngoại)', relation: 'Con của anh chị em ruột', call: 'Bác / Cậu / Dì', note: '' },

  // Qua hôn nhân
  { group: 'marriage', generation: '0', term: 'Vợ, Chồng', relation: 'Người kết hôn với mình', call: 'Chồng / Vợ', note: '' },
  { group: 'marriage', generation: '0', term: 'Anh rể', relation: 'Chồng của chị gái', call: 'Em', note: '' },
  { group: 'marriage', generation: '0', term: 'Em rể', relation: 'Chồng của em gái', call: 'Anh / Chị', note: '' },
  { group: 'marriage', generation: '0', term: 'Chị dâu', relation: 'Vợ của anh trai', call: 'Em', note: '' },
  { group: 'marriage', generation: '0', term: 'Em dâu', relation: 'Vợ của em trai', call: 'Anh / Chị', note: '' },
  { group: 'marriage', generation: '+1', term: 'Bố/Mẹ chồng, Bố/Mẹ vợ', relation: 'Bố mẹ của vợ hoặc chồng', call: 'Con (dâu / rể)', note: 'Thường gọi là bố, mẹ như bố mẹ đẻ.' },
  { group: 'marriage', generation: '−1', term: 'Con dâu, Con rể', relation: 'Vợ của con trai, chồng của con gái', call: 'Bố / Mẹ', note: '' },
  { group: 'marriage', generation: '0', term: 'Anh/Chị/Em bên vợ (bên chồng)', relation: 'Anh chị em ruột của vợ hoặc chồng', call: 'Anh / Chị / Em', note: 'Gọi theo vai của vợ/chồng mình.' },
];

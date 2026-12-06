// The only Thai and Chinese words the game may draw: the checked list from THAI-LOOK.md, exactly as written there.
// m = meaning (for SIGNS.md), use = where the world puts it. Road names beyond these come from OSM name:th tags, verbatim.
export const THAI = [
  { t: 'ก๋วยเตี๋ยว', m: 'Noodles', use: 'shop fascia, cart' }, { t: 'ข้าวมันไก่', m: 'Chicken rice', use: 'shop fascia, cart' }, { t: 'ร้านทอง', m: 'Gold shop', use: 'gold shop fascia (Yaowarat)' },
  { t: 'ชาเย็น', m: 'Thai iced tea', use: 'cart, sandwich board' }, { t: 'กาแฟโบราณ', m: 'Traditional Thai-style coffee', use: 'shop fascia, sandwich board' }, { t: 'น้ำแข็งใส', m: 'Shaved ice', use: 'cart' },
  { t: 'ผลไม้', m: 'Fruit', use: 'cart, shop fascia' }, { t: 'น้ำส้มคั้น', m: 'Squeezed orange juice', use: 'cart' }, { t: 'หอยทอด', m: 'Crisp shellfish pancake', use: 'shop fascia, cart' },
  { t: 'เป็ดย่าง', m: 'Roast duck', use: 'shop fascia' }, { t: 'ติ่มซำ', m: 'Dim sum', use: 'shop fascia' }, { t: 'โจ๊ก', m: 'Congee', use: 'shop fascia, cart' },
  { t: 'ขนมเบื้อง', m: 'Small crisp Thai filled crepes', use: 'cart' }, { t: 'ลูกชิ้นปิ้ง', m: 'Grilled meatballs on skewers', use: 'cart' }, { t: 'ร้านขายยา', m: 'Pharmacy', use: 'shop fascia' },
  { t: 'ซ่อมพัดลม', m: 'Fan repair', use: 'shop fascia' }, { t: 'เปิด', m: 'Open', use: 'door placard on sandwich board' }, { t: 'ถนนเยาวราช', m: 'Yaowarat Road', use: 'street-name plate on Yaowarat Road' },
  { t: 'ถนนทรงวาด', m: 'Song Wat Road', use: 'street-name plate on Song Wat Road' }, { t: 'ตลาดน้อย', m: 'Talad Noi (the area)', use: 'not placed yet' }, { t: 'วินมอเตอร์ไซค์', m: 'Motorcycle taxi rank', use: 'sign at the motorbike-taxi rank' },
  { t: 'ห้ามจอด', m: 'No parking', use: 'small sign on warehouse and workshop doors' }, { t: 'อร่อย', m: 'Delicious', use: 'sales pitch on carts and boards' },
  { t: 'เกาลัดคั่ว', m: 'Roasted chestnuts', use: 'cart' }, { t: 'น้ำเก๊กฮวย', m: 'Chrysanthemum drink', use: 'cart, sandwich board' }, { t: 'ปาท่องโก๋', m: 'Fried dough sticks', use: 'cart' },
  { t: 'ซาลาเปา', m: 'Steamed buns', use: 'shop fascia, cart' }, { t: 'บะหมี่', m: 'Egg noodles', use: 'shop fascia' }, { t: 'อะไหล่รถ', m: 'Vehicle spare parts', use: 'workshop fascia (Talad Noi)' },
];
export const NOT_USED = ['ปิด', 'ซอย', 'ระวังพื้นลื่น', 'เจ'];
export const CHINESE = [
  { t: '金行', m: 'Gold shop', use: 'blade sign on gold shops' }, { t: '茶', m: 'Tea', use: 'blade sign' }, { t: '麵', m: 'Noodles', use: 'blade sign' }, { t: '粥', m: 'Congee', use: 'blade sign' },
  { t: '藥房', m: 'Pharmacy', use: 'blade sign' }, { t: '魚丸', m: 'Fish balls', use: 'blade sign' }, { t: '燒鴨', m: 'Roast duck', use: 'blade sign' }, { t: '點心', m: 'Dim sum', use: 'blade sign' },
  { t: '咖啡', m: 'Coffee', use: 'blade sign' }, { t: '酒樓', m: 'Chinese dining house', use: 'blade sign on a building, never a cart' }, { t: '栗子', m: 'Chestnuts', use: 'blade sign' }, { t: '涼茶', m: 'Chinese herbal tea', use: 'blade sign' },
  { t: '油條', m: 'Fried dough sticks', use: 'blade sign' }, { t: '包子', m: 'Steamed buns', use: 'blade sign' }, { t: '雲吞麵', m: 'Wonton noodles', use: 'blade sign' },
];
export const CHINESE_NOT_USED = ['藥', '福'];

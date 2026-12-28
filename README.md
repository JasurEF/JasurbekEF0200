# VL loyiha tekshiruvchi

35–220 kV havo liniyasi loyihasini tekshiradigan veb-dastur (`index.html`). ЭВР, ЭВП, ЭВЛ, ЭВОЛС, ОФ kitoblari va ularning spetsifikatsiyalari (.С) PDF, DWG yoki DXF ko'rinishida yuklanadi. Fayllar brauzerning o'zida o'qiladi.

- Kitoblararo moslik: kuchlanish, provod, OKGT, uzunlik, tayanchlar soni va turi, spetsifikatsiya miqdori.
- O'zR PUE 2.5-bobi: yergacha gabarit (2.5.101, 2.5.108), kesishmalar (2.5.119–2.5.166), oraliq (2.5.39), provod kesimi (2.5.38, 2.5.41), yerga ulash (2.5.75), tros (2.5.62, 2.5.65), izolyatorlar (2.5.60).
- Kitob ichidagi nomuvofiqliklar (`js/vl-books.js`): profil va kesishmalar vedomosti, gabarit hisobi, ankerli uchastkalar, tayanchlar ro'yxati va soni, jamlama va spetsifikatsiya.
- Varaqlarni o'qish (`js/vl-sheets.js`): bo'ylama profil, o'tishlar hisobi, guruhlangan tayanchlar jadvali, spetsifikatsiya.
- Me'yorlar: `js/vl-norms.js`, qoidalar: `js/vl-rules.js`, jadvallarni o'qish: `js/vl-extract.js`.

Bino ichki tarmog'i uchun birinchi versiya `ichki.html` da, quyida tasvirlangan.

## Ishga tushirish

```
node serve.mjs
```

`index.html` ni ikki marta bosib ham ochish mumkin (bunda `js/oflayn.js` ishlaydi; `js/` o'zgarsa, `npm run build` bilan qayta yig'iladi). Server bilan http://localhost:8080 ochiladi. Windows da: `ochish.bat` dasturni ochadi (Node.js kerak emas), `yangila.bat` papkani GitHub dagi oxirgi versiyaga yangilaydi. Istalgan statik hostingga ham shu papkani o'zgartirmasdan joylash mumkin.

## Nimani tekshiradi

| Tekshiruv | O'zR PUE (2006) | 7-nashr |
|---|---|---|
| Avtomat va kabelning ruxsat etilgan toki | 3.1.11, 1.3.4–1.3.7 | 3.1.11, 1.3.4–1.3.7 |
| Hisobiy tok, avtomat va kabel | 3.1.4, 1.3.2 | 3.1.4, 1.3.2 |
| Eng kichik kesim | 7.1.33 | 7.1.34 |
| Himoya va nol tomiri | 1.7.78, 7.1.33, 7.1.59, 7.1.60 | 1.7.121, 1.7.126, 1.7.131, 7.1.36 |
| Qisqa tutashuv toki (shit qarshiligi kiritilsa) | 1.7.78 | 1.7.79 |
| Yoritish guruhi avtomati | 6.2.2 | 6.2.2 |
| UZO | eslatma sifatida | 7.1.79, 7.1.83 |
| Yerga ulash polosasi va qarshiligi | 1.7.71, 1.7.62, 1.7.64 | 1.7.111, 1.7.101, 1.7.103 |

Kuchlanish yo'qotilishi chegarasi (5 %) PUE bandi emas, uni foydalanuvchi belgilaydi.

## Manba va cheklovlar

- O'zR tahriri qiymatlari lex.uz matni bilan solishtirilgan (1845842, 1842337, 1815185, 1815661). 7-nashrning 1.7 va 7.1-boblari rasmiy matn bilan solishtirilmagan.
- Kabel, avtomat va nom chizmadagi joylashuviga qarab bog'lanadi. Natijadagi jadvalni chizma bilan solishtirish shart.
- Skaner qilingan yoki yozuvlari chiziqqa aylangan PDF o'qilmaydi.
- Yakuniy xulosani mutaxassis beradi.

## Tuzilishi

- `js/norms.js`: me'yoriy jadvallar
- `js/rules.js`: qoidalar
- `js/extract.js`: matndan liniyalarni ajratish
- `js/read.js`, `js/cad.js`: PDF, DWG, DXF o'qish
- `test/`: testlar (`npm test`)

Litsenziya: GPL-3.0, chunki DWG o'qish uchun LibreDWG (`vendor/libredwg`, @mlightcad/libredwg-web 0.10.1) ishlatilgan. PDF: pdf.js 6.5.438 (Apache-2.0).

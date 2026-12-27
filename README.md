# PUE tekshiruvchi

Elektr loyihasini PUE (ПУЭ) talablari bo'yicha dastlabki tekshiradigan veb-dastur. PDF, DWG va DXF fayllar brauzerning o'zida o'qiladi, serverga yuborilmaydi.

## Ishga tushirish

```
node serve.mjs
```

So'ng brauzerda http://localhost:8080 ochiladi. Istalgan statik hostingga ham shu papkani o'zgartirmasdan joylash mumkin.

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

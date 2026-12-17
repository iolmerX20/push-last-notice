# Мастерская «ПУШ»

## Модели

В [Foundry.blend](Foundry.blend) находятся колокол, сейфовая дверь, поворотная рукоять, булава, осколок карты и посох. [Рендер из Blender](Foundry.png) показывает все предметы вместе. Скрипт [foundry.js](foundry.js) создаёт их геометрию в Blender через Baku. Игра читает [экспорт GLB](../media/models/) и назначает материалы при загрузке. Насечки с обратной стороны щита, рукоять, монеты и свечение реагируют на состояние навыка.

Герои и Пуш собираются из трёхмерных частей при запуске. За покрой, маски, оружейные крепления и движение ткани отвечают [tailor.js](../src/tailor.js), [brocade.js](../src/brocade.js), [human.js](../src/human.js) и [tassels.js](../src/tassels.js). У Пуша отдельные веки, рот, язык, уши, лапы и шерсть. Направление роста и кривизну волокон задаёт [groom.js](../src/groom.js), движение тела и лица — [push.js](../src/push.js).

## Изображения

Для четырёх двумерных элементов использовался встроенный ImageGen. Здесь лежат исходные изображения PNG и точные тексты запросов. В автономную игру встроены их версии WebP.

| Элемент | Исходник | В игре | Запрос |
| --- | --- | --- | --- |
| Горная гряда за стенами двора | [range.png](range.png) | [range.webp](../media/sky/range.webp) | [sky-prompt.txt](sky-prompt.txt) |
| Хвоя на ветвях трёхмерных сосен | [pine.png](pine.png) | [pine.webp](../media/sky/pine.webp) | [pine-prompt.txt](pine-prompt.txt) |
| Каллиграфическая надпись | [title.png](title.png) | [title.webp](../media/interface/title.webp) | [title-prompt.txt](title-prompt.txt) |
| Фляга и три значка навыков | [hud.png](hud.png) | [hud.webp](../media/interface/hud.webp) | [hud-prompt.txt](hud-prompt.txt) |

Присланный референс служил ориентиром для композиции, масштаба, палитры и характера Пуша. В готовом файле его нет. Камера свободно обходит двор, персонажей и колокольню. Примеры приёмов на экране выбора — ролики из движка.

## Материалы и звук

Сканы покрытий и источник окружающего освещения — [Poly Haven](https://polyhaven.com/license). [Список исходных наборов](../licenses/materials.txt) и [скрипт подготовки карт](../tools/materials.mjs) включены. В карте с суффиксом `-nh` каналы R и G задают направление нормали, B содержит относительную высоту.

Свет и отражения на материалах рассчитаны по [снежному полю](https://polyhaven.com/a/snow_field). В [панораме HDR](dusk.hdr) сохранены исходные данные. [Скрипт подготовки](../tools/lightprobe.mjs) рассчитывает рассеяние на поверхностях разной шероховатости и проверяет точное восстановление карты в формате RGBA16F. Движок читает [упакованную карту](../media/sky/dusk.zz) при запуске.

Все три музыкальные темы синтезированы специально для игры [скриптом партитуры](../tools/score.py). [Звуковой движок](../src/sound.js) рассчитывает ветер, звон, движение, попадания и отклики интерфейса в Web Audio.

## Запросы к ImageGen


### sky-prompt.txt

Use case: photorealistic-natural. A wide 3:1 cylindrical photographic panorama to be used as the distant mountain sky backdrop of a cinematic winter game. Imagine a place deep in the Huangshan mountains in China, in the midst of a winter snowstorm clearing. Viewed horizontally from halfway up a mountain, facing a dramatic towering sheer precipitous wall of dark granite spires, thin craggy ledges showing powdery white snow and hundreds of stunted black pines, ancient Chinese temple halls with ornate upturned dark eaves dusted with snow barely visible high in the crags tucked into the mountainside at different elevations, tiny in the vastness. A ravine with drifting slate blue-gray vapor plunges between them revealing ghostly higher peaks behind; complex broken ragged cliff silhouettes. Clouds curl around the sides of the cliffs like a sea of mist. The far left and right edges show mist veiling the cliffs. Upper quarter shows luminous diffuse overcast silver sky with soft clouds, no direct sun, pale light from the upper left. Lower quarter shows the rock and pine cliffs plunging down into silver mist at the bottom edge. Nothing close to the camera. No ground or foreground, no frames, no people, no text, no large snowflakes, no watermarks, no blue sky, no saturated colors. Very realistic digital cinema still with long-lens compression, cool muted slate palette with charcoal rocks, almost monochrome. Rich in atmospheric depth, forms and fine details. Make it as wide as possible, horizontal, 3:1.


### pine-prompt.txt

Use case: photorealistic-natural. A single botanical element as a transparent cutout texture for a real-time 3D tree model. Photograph of one whole small branch tip of a rugged Huangshan Chinese mountain pine in winter, flattened horizontal shape like a windswept bonsai branch, viewed in profile, in cold overcast light as if snowing. A short thick dark twisted stem visible entering from bottom center of the image, splitting into several crooked thin branches that fan out sideways and upwards and carry loose distinct tufts of long sparse spiky dark blue green black pine needles. Light thin uneven deposits of frozen white powder snow rest on top of some of the long needle clusters. Dramatically natural asymmetrical irregular silhouette, gaps between the little bundles of pine needles. All of the branch is visible within the image, large and sharp, horizontal 3:2 composition. Transparent background, with actual transparent gaps between twigs. One botanical element only. No trunk, no overall tree, no pinecones or ornaments, no lettering, no background, no cast shadow, no outline. Photorealistic with crisp but natural tones, every individual needle sharp.


### title-prompt.txt

Production-ready transparent lettering asset for a Russian cinematic action game. A single word written in three uppercase Russian Cyrillic letters "ПУШ". Ensure those exact three Cyrillic characters are perfectly legible: П (rectangular inverted U, two pillars with flat top), У (like a Y with sweeping descender curved left), Ш (three upright strokes joined at their BASE like a comb). These are the ONLY THREE LETTERS, they fill the entire canvas in a very wide single horizontal wordmark. 
A master calligrapher hand-painted the word in pale antique champagne-gold metallic ink with a huge, real Chinese calligraphy brush. Striking and iconic, dashing, fierce but elegant, very bold thick angular strokes, light forward slant, assertive, restrained, with the У descending in the middle in a dramatic expressive flourish that whips down and to the left. Rich and tactile bristle detail on broken edges of the strokes, dry ink streaks at tapered ends, flecks of worn gold leaf, subtle irregular honey and ivory highlights. Each character has its own beautiful hand-drawn gesture. Predominantly light warm muted ivory gold, readable against a very dark background. Three strokes of the final Ш are almost vertical. Flat traditional sumi-e brushwork, realistic tangible ink texture, NOT 3D bevels. 
Very wide landscape logo aspect ratio 2.7:1, small transparent safety margin all around. This is purely an isolated typographic cutout on transparent alpha. ABSOLUTELY NO BACKGROUND. No additional text of any kind, no red seal, no shapes, no underline, no drop shadow, no border, no illustration, no characters or environment, no Latin letters, no watermark. Do not transliterate. Only "ПУШ".


### hud-prompt.txt

A transparent sprite sheet for a realistic, dark cinematic martial arts action RPG, exactly FOUR separate game inventory icons in a perfectly aligned 2 by 2 SQUARE grid, no lines, no background. 1:1 square format; each object centered in its own equal square quadrant with generous empty space around, occupying 76% of its cell height. There are exactly 4 cutouts, each entirely visible. The top left item is a potion vessel, the other three items are matching round engraved skill medallions. They are NOT buttons. High-end photorealistic 3D PBR still life, intricately handcrafted antique details, cold steel rim, tarnished warm brass inlay and golden highlights, deep oxidized metal shadows. Cinematic moonlight on upper left and warm firelight on lower right. Weathered, grounded, a little snowy, no magic glow except inside the flask. Clear bold silhouettes legible at small size.
TOP LEFT centered at 25%,25%: one upright ornate double-bulbed Chinese pilgrim gourd flask. Smaller round upper bulb above large lower bulb. Translucent dark smoky amber glass full of luminous golden tea inside, beautiful realistic shine, wrapped in thin ornate bronze filigree bands, metal stopper, a small loose deep red silk cord on the neck. No circle or backdrop for this one.
TOP RIGHT centered at 75%,25%: circular HEAVY IRON BANK VAULT DOOR shield, front view. Substantial dark oxidized steel plate with gold rim, a bold raised metallic brass six-spoke safe wheel relief and small rivets around a stepped ring. 
BOTTOM LEFT centered at 25%,75%: round dark iron medallion the same size, with a large folded antique ivory origami paper crane bird relief in the center. A few subtle red paper accents. Thin engraved golden filigree rim.
BOTTOM RIGHT centered at 75%,75%: round dark iron medallion same size, with THREE golden Chinese cash coins in triangular overlapping arrangement, each coin has a bold square opening in center, held together by red thread. Thin engraved golden filigree rim.
Keep all three dark steel circular medallions same size, front facing, high contrast, no perspective distortion. Empty transparent margin around every separate item. Isolated transparent alpha, no background, NO lettering, NO numbers, NO text, NO labels, NO extra objects or specks, no shadows outside objects. No frame around the whole image. Just four detailed cutout items.


from PIL import Image
im = Image.open('/downloads/cloud-browser-20261209-201025.png')
w, h = im.size
print(w, h)
# rows roughly: 1 at y~20-100, 2 at y~100-160, 3 at y~170-270, 4 at y~280-340
for name, box in [('r1', (100, 20, 390, 100)), ('r2', (180, 100, 390, 165))]:
    im.crop(box).resize(((box[2]-box[0])*3, (box[3]-box[1])*3), Image.LANCZOS).save('/downloads/zoom-%s.png' % name)
print('ok')

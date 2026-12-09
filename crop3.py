from PIL import Image
im = Image.open('/downloads/cloud-browser-20261209-201228.png')
box = (180, 212, 325, 258)
c = im.crop(box)
c = c.resize((c.width * 7, c.height * 7), Image.LANCZOS)
c.save('/downloads/zoom-live-title.png')
print(c.size)

import io
import os
from pathlib import Path
import qrcode
from PIL import Image
from playwright.sync_api import sync_playwright

BASE = os.getenv("TEST_URL", "http://127.0.0.1:8000/")
def qr(text, box=8):
    code = qrcode.QRCode(box_size=box, border=4)
    code.add_data(text)
    code.make(fit=True)
    return code.make_image(fill_color="black", back_color="white").convert("RGB")

def png(img):
    b = io.BytesIO()
    img.save(b, format="PNG")
    return b.getvalue()

def run(browser, name):
    context = browser.new_context(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True)
    page = context.new_page()
    page.add_init_script("""Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.shared=data.text;}}); Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text;}}});""")
    errors=[]
    requests=[]
    page.on("pageerror",lambda err: errors.append(str(err)))
    page.on("request",lambda req: requests.append(req.url))
    page.goto(BASE)
    assert page.locator("#pick").is_visible()
    cases = [
        ("https","https://example.com/",qr("https://example.com/"),True),
        ("long","https://example.com/?q="+"a"*250,qr("https://example.com/?q="+"a"*250),True),
        ("query","https://example.com/?a=1&b=2#x",qr("https://example.com/?a=1&b=2#x"),True),
        ("Japanese","https://example.com/日本語",qr("https://example.com/日本語"),True),
        ("text","こんにちは <script>alert(1)</script>",qr("こんにちは <script>alert(1)</script>"),False),
        ("rotated","https://example.com/rotate",qr("https://example.com/rotate").rotate(90),True),
        ("low-resolution","https://example.com/low",qr("https://example.com/low",2),True),
        ("javascript","javascript:alert(1)",qr("javascript:alert(1)"),False),
        ("data","data:text/html,<h1>test</h1>",qr("data:text/html,<h1>test</h1>"),False),
        ("credentials","https://example.com@evil.example/",qr("https://example.com@evil.example/"),False),
        ("http","http://example.com/",qr("http://example.com/"),True),
    ]
    shot=Image.new("RGB",(750,1334),"#e0e7ef")
    shot.paste(qr("https://example.com/screenshot"),(150,450))
    cases.append(("screenshot","https://example.com/screenshot",shot,True))
    for label,raw,img,allowed in cases:
        page.locator("#file").set_input_files({"name":label+".png","mimeType":"image/png","buffer":png(img)})
        page.locator("#result").wait_for(state="visible",timeout=15000)
        assert page.locator("#value").input_value()==raw,label
        assert page.locator("#preview").is_visible(),label
        assert page.locator("#open").is_visible()==allowed,label
        if allowed: assert page.locator("#open").get_attribute("href").startswith(("https://","http://"))
        else: assert page.locator("#open").get_attribute("href") is None
        assert page.url==BASE, "Unexpected navigation"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),label
        page.locator("#copy").click()
        assert page.evaluate("window.copied")==raw
        page.locator("#share").click()
        assert page.evaluate("window.shared")==raw
        page.locator("#reset").click()
        assert page.locator("#result").is_hidden()
        print(name,label,"PASS",flush=True)
    for label,contents in [("blank",png(Image.new("RGB",(300,300),"white"))),("corrupt",b"invalid")]:
        page.locator("#file").set_input_files({"name":label+".png","mimeType":"image/png","buffer":contents})
        page.locator('#status[data-error="true"]').wait_for(timeout=15000)
        assert page.locator("#result").is_hidden()
        print(name,label,"PASS",flush=True)
    page.locator("#capture").set_input_files({"name":"photo.png","mimeType":"image/png","buffer":png(qr("https://example.com/open"))})
    page.locator("#result").wait_for(state="visible")
    assert page.locator("#value").input_value()=="https://example.com/open"
    context.route("https://example.com/**", lambda route: route.fulfill(status=200,body="test destination"))
    with page.expect_popup() as popup:
        page.locator("#open").click()
    target=popup.value
    target.wait_for_load_state()
    assert target.url=="https://example.com/open"
    assert page.url==BASE
    target.close()
    assert not errors, errors
    assert not [u for u in requests if not u.startswith(BASE) and not u.startswith(("blob:","data:"))],requests
    print(name,"capture input / explicit link / no external requests / no page errors PASS",flush=True)
    context.close()

if __name__=="__main__":
    with sync_playwright() as p:
        for name in ("chromium","webkit"):
            browser=getattr(p,name).launch()
            try: run(browser,name)
            finally: browser.close()

"""Run with Python Playwright and installed Chromium. CHROMIUM_PATH overrides the binary."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
root = Path(__file__).resolve().parents[1] / 'holochain_music' / 'ui'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
    page=b.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(error))
    page.set_default_timeout(3000)
    def route(r):
        f=root/r.request.url.split('/')[-1]
        if f.is_file(): r.fulfill(path=f)
        else: r.abort()
    page.route('**/*',route)
    page.goto('http://localhost/index.html')
    page.evaluate("""() => {
            state.agent='artist'; state.online=true; toast=()=>{};
            window.fixture={profile:{display_name:'Mira',biography:'Ambient music'},albums:[],tracks:[{title:'Under the Pines',file_id:'f',key:'artist:1',artist_agent:'artist',artist_name:'Mira',duration_ms:180000}]};
            api=async (path,data)=>{
                    if(path.endsWith('/profile')) fixture.profile=data;
                    if(path.endsWith('/request')) window.order=data;
                    return path==='/api/library'?{tracks:window.order?[{track_key:'artist:1',file_id:'f',rental_note:order.note}]:[]}:fixture;
            };
            show('publish');
    }""")
    for width in [1280,375]:
        page.set_viewport_size({'width':width,'height':820})
        page.evaluate("state.agent='artist';window.order=null;libraryById.clear();show('publish')")
        page.get_by_label('Accept payments').select_option('rent')
        page.get_by_label('Network DNA').fill('uhC0k'+'D'*48)
        page.get_by_label('Recipient agent key').fill('uhCAk'+'A'*48)
        page.get_by_label('Unit',exact=True).fill('HF')
        page.get_by_label('Rental price').fill('0')
        page.get_by_text('Save profile').click()
        assert page.locator('.payment-error').is_visible()
        page.get_by_label('Rental price').fill('2.50')
        page.get_by_text('Save profile').click()
        page.evaluate("show('publish')")
        assert page.get_by_label('Biography').input_value()=='Ambient music'
        assert page.get_by_label('Rental price').input_value()=='2.50'
        page.evaluate("state.agent='listener';show('artist','artist')")
        page.get_by_text('Rent 24 h · 2.50 HF').click()
        page.get_by_text('Send rental request').click()
        link=page.get_by_text('Review in Unyt Sandbox')
        assert link.is_visible()
        assert link.get_attribute('href').endswith('&amount=2.50%20HF&memo=Rental%20'+page.evaluate("order.note.split(' ').at(-1)"))
        assert page.locator('dialog').evaluate('(el) => el.scrollWidth <= el.clientWidth')
        page.keyboard.press('Escape')
        page.get_by_text('Review rental · 2.50 HF').click()
        assert link.is_visible()
        page.keyboard.press('Escape')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.evaluate("""() => {fixture.requests=[{note:order.note,track_title:'Under the Pines',listener_agent:'listener',kind:'stream'}];fixture.verification='Connected';show('requests')}""")
        page.get_by_text('Awaiting verification').wait_for()
        assert not page.get_by_text('Review and grant 24 h').count()
        page.evaluate("fixture.verification=null;show('requests')")
        page.get_by_text('Review and grant 24 h').wait_for()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.evaluate("state.agent='artist';window.order=null;libraryById.clear();show('publish')")
        page.get_by_label('Accept payments').select_option('both')
        page.get_by_label('Purchase price').fill('10.00')
        page.get_by_label('Purchase unit').fill('HF')
        page.get_by_text('Save profile').click()
        page.evaluate("show('publish')")
        assert page.get_by_label('Purchase price').input_value() == '10.00'
        assert page.get_by_label('Biography').input_value() == 'Ambient music'
        page.evaluate("state.agent='listener';show('artist','artist')")
        assert page.get_by_text('Rent 24 h · 2.50 HF').is_visible()
        page.get_by_text('Buy · 10.00 HF').click()
        page.get_by_text('Send purchase request').click()
        assert page.evaluate("order.kind") == 'perpetual-personal'
        assert link.get_attribute('href').endswith('&amount=10.00%20HF&memo=Purchase%20'+page.evaluate("order.note.split(' ').at(-1)"))
        page.keyboard.press('Escape')
        page.get_by_text('Review purchase · 10.00 HF').wait_for()
        assert not page.get_by_text('Rent 24 h · 2.50 HF').count()
        page.evaluate("libraryById.set('f',{grant_kind:'perpetual-personal',playable:true});show('artist','artist')")
        assert not page.get_by_text('Buy · 10.00 HF').count()
        page.evaluate("""() => {
          state.agent='artist'; window.order=null; libraryById.clear();
          const album_id='d'.repeat(32);
          fixture.albums=[{album_id,title:'Woodland'}];
          fixture.tracks=['Birch','Oak'].map((title,i)=>({
            title,album_id,file_id:(i?'b':'a').repeat(64),key:'artist:'+i,
            artist_agent:'artist',artist_name:'Mira',duration_ms:180000,track_number:i+1
          }));
          show('publish');
        }""")
        page.get_by_text('Individual prices and album discounts').click()
        page.get_by_label('Track · Birch').fill('5')
        page.get_by_label('Album total · Woodland').fill('15')
        page.get_by_text('Save profile').click()
        assert page.locator('.payment-error').is_visible()
        page.get_by_label('Album total · Woodland').fill('12')
        page.get_by_text('Save profile').click()
        page.evaluate("state.agent='listener';show('artist','artist')")
        page.get_by_text('Buy · 5 HF', exact=True).wait_for()
        page.get_by_text('Buy album · 12 HF').click()
        page.get_by_text('Send purchase request').click()
        assert link.get_attribute('href').endswith('&amount=12%20HF&memo=Album%20'+page.evaluate("order.note.split(' ').at(-1)"))
        page.keyboard.press('Escape')
        page.evaluate("""() => {
          library=fixture.tracks.map((t,i)=>({...t,playable:true,grant_kind:'perpetual-personal',
             purchase_receipt:i?null:{product:'Album',price:'12',unit:'HF',reference:'a'.repeat(32),issued_at:123456,licence_id:'receipt'}
          }));
          libraryById=new Map(library.map(t=>[t.file_id,t]));show('library');
        }""")
        page.get_by_text('Purchased Music', exact=True).click()
        page.get_by_text('Album receipt · 12 HF').click()
        assert page.get_by_text('Save receipt',exact=True).is_visible()
        assert not page.get_by_text('Oak', exact=True).count()
        page.evaluate("fixture.tracks=[{title:'Under the Pines',file_id:'f',key:'artist:1',artist_agent:'artist',artist_name:'Mira',duration_ms:180000}];fixture.albums=[];fixture.profile.biography='Ambient music'")
    assert not errors, errors
    b.close()

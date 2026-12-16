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
        page.evaluate("""() => {
          const a={dna:'networkA',recipient:'artist',symbol:'HF',unit_index:'0'};
          const now=1750000000;
          const sale=(product,price,n)=>({...a,product,price,settled:now-60,title:'River '+n,
            release_id:String(n),memo:'a'.repeat(32),state:'issued'});
          fixture.sales=[sale('Purchase','1.100001',1),sale('Rental','2.20',1),
            {...sale('Album','12',2),state:'reserved'}, {...sale('Rental','8',3),dna:'networkB'},
            {...sale('Rental','4',4),settled:now-86400*60}];
          Object.assign(fixture,{as_of:now,account:a,balance:{amount:'60.04',at:now},
            status:'Connected',pending:[{title:'Incoming track',product:'Purchase',received:now}]});
          earningsFilter.days='30';earningsFilter.product='';earningsFilter.account='';
        }""")
        page.locator('[data-view="earnings"]').click()
        gross = page.locator('.earn-metric').first.locator('strong')
        assert gross.inner_text() == '15.300001 HF'
        assert page.get_by_text('60.04 HF',exact=True).is_visible()
        assert page.get_by_text('1 delivery needs review').is_visible()
        assert page.locator('.earn-sale').count() == 3
        assert page.locator('.earn-ranks .earn-bar').count() == 2
        assert page.get_by_text('Incoming track').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.get_by_label('Period',exact=True).select_option('0')
        assert gross.inner_text() == '19.300001 HF'
        page.get_by_label('Order type').select_option('Album')
        assert gross.inner_text() == '12.00 HF'
        page.get_by_label('Collaborator percentage').fill('25')
        assert page.get_by_text('Collaborators 25% · 3.00 HF').is_visible()
        page.get_by_label('Receiving account').select_option(index=1)
        assert gross.inner_text() == '0.00 HF'
        page.get_by_label('Order type').select_option('')
        assert gross.inner_text() == '8.00 HF'
        assert page.locator('.earn-metric').last.locator('strong').inner_text() == 'Unavailable'
        page.evaluate("""() => {
          const previous = api;
          window.prefs={show_artist_studio:true};
          window.calls=[];
          api=async (path, data) => {
            calls.push(path);
            if (path==='/api/identity') return {settings:prefs};
            if (path==='/api/settings') {
              if (window.failSave) throw Error('Cannot save');
              Object.assign(prefs,data);return {settings:prefs};
            }
            if (path==='/api/state') return {...prefs,online:true,player:null};
            if (path==='/api/grants/sync') return {new_grants:0};
            return previous(path,data);
          };
          show('settings');
        }""")
        toggle = page.get_by_role('switch', name='Show Artist Studio')
        assert toggle.is_checked()
        toggle.click()
        nav = page.locator('#studio-nav')
        assert nav.is_hidden()
        assert page.locator('[data-view="library"]').is_visible()
        assert page.locator('[data-view="artists"]').is_visible()
        page.evaluate("show('publish')")
        assert page.evaluate("view") == 'settings'
        page.evaluate("async () => {ticks=2;calls.length=0;await slowPoll()}")
        assert page.evaluate("calls.includes('/api/grants/sync') && !calls.includes('/api/artist/requests')")
        page.evaluate("async () => {applyStudioPreference(true);await poll();show('settings')}")
        assert not toggle.is_checked() and nav.is_hidden()
        page.evaluate("window.failSave=true")
        toggle.click()
        assert not toggle.is_checked() and nav.is_hidden()
        page.evaluate("window.failSave=false")
        toggle.click()
        assert toggle.is_checked() and nav.is_visible()
        page.locator('[data-view="earnings"]').click()
        page.get_by_text('Artist earnings', exact=True).wait_for()
        page.evaluate("applyStudioPreference(false)")
        assert page.evaluate("view") == 'library'
        page.evaluate("applyStudioPreference(true)")
    assert not errors, errors
    b.close()

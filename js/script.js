/* Davilanco shared frontend controller. Page-specific behavior is initialized by route/element presence. */
(function () {
  'use strict';
  const CART_KEY = 'davilanco_cart_v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = value => new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:2}).format(Number(value)||0);
  async function request(path, options = {}) {
    const response = await fetch(path, { credentials:'same-origin', cache:'no-store', ...options, headers:{Accept:'application/json',...(options.headers||{})} });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || body.message || 'The request could not be completed.');
    return body;
  }
  function readCart(){ try{return JSON.parse(localStorage.getItem(CART_KEY)||'[]')}catch{return[]} }
  function writeCart(items){ localStorage.setItem(CART_KEY,JSON.stringify(items)); updateCartCount(); }
  function updateCartCount(){ const count=readCart().reduce((n,item)=>n+(Number(item.quantity)||0),0); $$('#cartCount').forEach(el=>el.textContent=count); }
  function notify(message){const toast=$('#toast');if(!toast)return;toast.textContent=message;toast.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>toast.classList.remove('show'),2200);}
  function addToCart(product){const cart=readCart();const found=cart.find(x=>String(x.id)===String(product.id));if(found)found.quantity=(Number(found.quantity)||0)+1;else cart.push({id:product.id,name:product.name,price:Number(product.price)||0,image:product.image||'',quantity:1});writeCart(cart);notify('Added to your bag');}
  function productCard(product){const image=product.image||product.image_url||'';return '<article class="product-card"><a href="/product.html?id='+encodeURIComponent(product.id)+'"><div class="product-image">'+(image?'<img loading="lazy" src="'+escapeHTML(image)+'" alt="'+escapeHTML(product.name)+'">':'<span class="product-placeholder">✳</span>')+'</div><div class="product-info"><div class="product-category">'+escapeHTML(product.category||'Davilanco find')+'</div><h3 class="product-name">'+escapeHTML(product.name||'Product')+'</h3><div class="product-bottom"><span class="product-price">'+money(product.price)+'</span></a><button class="add-button" type="button" data-add="'+escapeHTML(product.id)+'" aria-label="Add '+escapeHTML(product.name)+' to bag">+</button></div></div></article>';}
  let products=[];
  async function loadProducts(){
    const grid=$('#productGrid');if(!grid)return;
    grid.innerHTML='<div class="loading-card">Loading the good stuff…</div>';
    try{
      const data=await request('/api/products');
      products=Array.isArray(data)?data:(data.products||data.results||[]);
      const params=new URLSearchParams(location.search);
      const category=params.get('category')||'all';
      if(category!=='all') products=products.filter(p=>String(p.category||'').toLowerCase().includes(category.toLowerCase()));
      renderProducts();
    }catch(error){grid.innerHTML='<div class="loading-card">We could not load products right now. Please refresh in a moment.</div>';const status=$('#productStatus');if(status)status.textContent=error.message;}
  }
  function renderProducts(){
    const grid=$('#productGrid');if(!grid)return;
    let shown=[...products];const active=$('.chip.active');const category=active?.dataset.category;
    if(category&&category!=='all')shown=shown.filter(p=>String(p.category||'').toLowerCase().includes(category));
    const sort=$('#sortProducts')?.value;
    if(sort==='price-low')shown.sort((a,b)=>a.price-b.price);
    if(sort==='price-high')shown.sort((a,b)=>b.price-a.price);
    if(sort==='newest')shown.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
    const query=$('#searchInput')?.value.trim().toLowerCase();
    if(query)shown=shown.filter(p=>(p.name+' '+(p.description||'')+' '+(p.category||'')).toLowerCase().includes(query));
    grid.innerHTML=shown.length?shown.map(productCard).join(''):'<div class="loading-card">No products found in this collection yet.</div>';
    const status=$('#productStatus');if(status)status.textContent=shown.length+' product'+(shown.length===1?'':'s');
  }
  function initNavigation(){
    const toggle=$('#menuToggle'),nav=$('#mainNav');toggle?.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close menu':'Open menu');});
    $('#searchForm')?.addEventListener('submit',e=>{e.preventDefault();document.querySelector('#shop')?.scrollIntoView({behavior:'smooth'});renderProducts();});
    $('#searchInput')?.addEventListener('input',renderProducts);
    $('#categoryFilters')?.addEventListener('click',e=>{const chip=e.target.closest('[data-category]');if(!chip)return;$$('.chip').forEach(x=>x.classList.toggle('active',x===chip));renderProducts();});
    $('#sortProducts')?.addEventListener('change',renderProducts);
  }
  function initCart(){
    const host=$('#cartItems');if(!host)return;
    function render(){const cart=readCart();if(!cart.length){host.innerHTML='<div class="empty-state"><h2>Your bag is waiting.</h2><p class="muted">Add something you love and it will show up here.</p><a class="button button-dark" href="/">Continue shopping ↗</a></div>';$('#cartTotal')&&($('#cartTotal').textContent=money(0));return;}
      host.innerHTML=cart.map(item=>'<article class="panel cart-row"><div><strong>'+escapeHTML(item.name)+'</strong><p class="muted">'+money(item.price)+' each</p></div><div class="cart-controls"><button data-qty="'+escapeHTML(item.id)+'" data-delta="-1">−</button><span>'+item.quantity+'</span><button data-qty="'+escapeHTML(item.id)+'" data-delta="1">+</button><button data-remove="'+escapeHTML(item.id)+'">Remove</button></div><strong>'+money(item.price*item.quantity)+'</strong></article>').join('');
      $('#cartTotal')&&($('#cartTotal').textContent=money(cart.reduce((s,x)=>s+x.price*x.quantity,0)));
    }
    host.addEventListener('click',e=>{const qty=e.target.closest('[data-qty]'),remove=e.target.closest('[data-remove]');let cart=readCart();if(qty){const item=cart.find(x=>String(x.id)===qty.dataset.qty);if(item)item.quantity+=Number(qty.dataset.delta);cart=cart.filter(x=>x.quantity>0);}if(remove)cart=cart.filter(x=>String(x.id)!==remove.dataset.remove);writeCart(cart);render();});render();
  }
  function initProductDetail(){
    const host=$('#productDetail');if(!host)return;
    const id=new URLSearchParams(location.search).get('id');
    request('/api/products').then(data=>{const list=Array.isArray(data)?data:(data.products||data.results||[]);const p=list.find(x=>String(x.id)===String(id));if(!p){host.textContent='Product not found.';return;}host.innerHTML='<div class="product-detail-image">'+(p.image?'<img src="'+escapeHTML(p.image)+'" alt="'+escapeHTML(p.name)+'">':'✳')+'</div><div><p class="eyebrow">'+escapeHTML(p.category||'DAVILANCO FIND')+'</p><h1>'+escapeHTML(p.name)+'</h1><h2>'+money(p.price)+'</h2><p>'+escapeHTML(p.description||'')+'</p><button class="button button-dark" id="detailAdd">Add to bag ↗</button></div>';$('#detailAdd').addEventListener('click',()=>addToCart(p));}).catch(()=>host.textContent='Product details are temporarily unavailable.');
  }
  function initAuthForms(){
    $('#loginForm')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,msg=$('#formMessage');try{const data=await request('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({login:form.login?.value||form.email?.value,password:form.password.value})});if(msg)msg.textContent='Signed in. Redirecting…';location.href=data.user?.role==='admin'?'/admin/':data.user?.role==='seller'?'/seller/':'/dashboard/';}catch(err){if(msg)msg.textContent=err.message;}});
    $('#registerForm')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,msg=$('#formMessage');const body=Object.fromEntries(new FormData(form));try{await request('/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(msg)msg.textContent='Account created. Check your email to verify it.';location.href='/verify-email.html?email='+encodeURIComponent(body.email||'');}catch(err){if(msg)msg.textContent=err.message;}});
  }
  document.addEventListener('click',e=>{const button=e.target.closest('[data-add]');if(button){const p=products.find(x=>String(x.id)===button.dataset.add);if(p)addToCart(p);}});
  document.addEventListener('DOMContentLoaded',()=>{updateCartCount();initNavigation();loadProducts();initCart();initProductDetail();initAuthForms();const year=$('#year');if(year)year.textContent=new Date().getFullYear();});
})();
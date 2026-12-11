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
  function addToCart(product){const cart=readCart();const found=cart.find(x=>String(x.id)===String(product.id));if(found)found.quantity=(Number(found.quantity)||0)+1;else cart.push({id:product.id,name:product.name,price:Number(product.price)||0,image:product.image||'',quantity:1});writeCart(cart);request('/api/cart',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:product.id,quantity:1})}).catch(()=>{});notify('Added to your bag');}
  async function mergeGuestCart(){const guest=readCart();if(!guest.length)return;const data=await request('/api/cart/merge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:guest.map(x=>({productId:x.id,quantity:x.quantity}))})});const merged=(data.items||[]).map(x=>({id:x.product_id,name:x.product_name,price:Number(x.price)||0,image:x.image||'',quantity:Number(x.quantity)||1}));writeCart(merged);}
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
    host.addEventListener('click',e=>{const qty=e.target.closest('[data-qty]'),remove=e.target.closest('[data-remove]');let cart=readCart();if(qty){const item=cart.find(x=>String(x.id)===qty.dataset.qty);if(item)item.quantity+=Number(qty.dataset.delta);cart=cart.filter(x=>x.quantity>0);const changed=cart.find(x=>String(x.id)===qty.dataset.qty);request('/api/cart',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:qty.dataset.qty,quantity:changed?changed.quantity:0})}).catch(()=>{});}if(remove){cart=cart.filter(x=>String(x.id)!==remove.dataset.remove);request('/api/cart?product_id='+encodeURIComponent(remove.dataset.remove),{method:'DELETE'}).catch(()=>{});}writeCart(cart);render();});render();request('/api/cart').then(data=>{const server=(data.items||[]).map(x=>({id:x.product_id,name:x.product_name,price:Number(x.price)||0,image:x.image||'',quantity:Number(x.quantity)||1}));writeCart(server);render();}).catch(()=>{});
  }
  function initProductDetail(){
    const host=$('#productDetail');if(!host)return;
    const id=new URLSearchParams(location.search).get('id');
    request('/api/products').then(data=>{const list=Array.isArray(data)?data:(data.products||data.results||[]);const p=list.find(x=>String(x.id)===String(id));if(!p){host.textContent='Product not found.';return;}host.innerHTML='<div class="product-detail-image">'+(p.image?'<img src="'+escapeHTML(p.image)+'" alt="'+escapeHTML(p.name)+'">':'✳')+'</div><div><p class="eyebrow">'+escapeHTML(p.category||'DAVILANCO FIND')+'</p><h1>'+escapeHTML(p.name)+'</h1><h2>'+money(p.price)+'</h2><p>'+escapeHTML(p.description||'')+'</p><button class="button button-dark" id="detailAdd">Add to bag ↗</button></div>';$('#detailAdd').addEventListener('click',()=>addToCart(p));}).catch(()=>host.textContent='Product details are temporarily unavailable.');
  }
  function initAuthForms(){
    $('#loginForm')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,msg=$('#formMessage');try{const data=await request('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({login:form.login?.value||form.email?.value,password:form.password.value})});if(msg)msg.textContent='Signed in. Syncing your bag…';try{await mergeGuestCart();}catch(syncError){console.warn('Guest cart sync deferred:',syncError);}location.href=data.user?.role==='admin'?'/admin/':data.user?.role==='seller'?'/seller/':'/dashboard/';}catch(err){if(msg)msg.textContent=err.message;}});
    $('#registerForm')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,msg=$('#formMessage');const body=Object.fromEntries(new FormData(form));body.referralCode=new URLSearchParams(location.search).get('ref')||'';try{await request('/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(msg)msg.textContent='Account created. Check your email to verify it.';location.href='/verify-email.html?email='+encodeURIComponent(body.email||'');}catch(err){if(msg)msg.textContent=err.message;}});
  }
  document.addEventListener('click',e=>{const button=e.target.closest('[data-add]');if(button){const p=products.find(x=>String(x.id)===button.dataset.add);if(p)addToCart(p);}});
  function initCheckout(){
    const form=$('#checkoutForm');if(!form)return;
    const cart=readCart();const summary=$('#checkoutSummary');const total=cart.reduce((sum,item)=>sum+item.price*item.quantity,0);
    if(summary)summary.innerHTML=cart.length?cart.map(item=>'<p>'+escapeHTML(item.name)+' × '+item.quantity+' <strong>'+money(item.price*item.quantity)+'</strong></p>').join('')+'<hr><h3>'+money(total)+'</h3>':'<p>Your bag is empty.</p>';
    if(!cart.length){form.querySelector('button[type=submit]').disabled=true;return;}
    form.addEventListener('submit',async e=>{
      e.preventDefault();const message=$('#checkoutMessage');const button=form.querySelector('button[type=submit]');button.disabled=true;if(message)message.textContent='Preparing your order…';
      try{
        const customer=Object.fromEntries(new FormData(form));
        if(customer.payment_method==='bank_transfer'){if(message)message.textContent='Creating your bank-transfer order…';const transfer=await request('/api/bank-transfer/initialize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customer,items:cart.map(item=>({productId:item.id,quantity:item.quantity}))})});if(message)message.innerHTML='<strong>Order '+escapeHTML(transfer.order_number)+' created — awaiting transfer.</strong><p>Amount: '+money(transfer.total)+'</p><p>Bank: '+escapeHTML(transfer.bank.name)+'</p><p>Account name: '+escapeHTML(transfer.bank.account_name)+'</p><p>Account number: <strong>'+escapeHTML(transfer.bank.account_number)+'</strong></p><p>Reference: <strong>'+escapeHTML(transfer.reference)+'</strong></p><p>'+escapeHTML(transfer.instructions)+'</p><p>After transferring, your order will be processed when payment is confirmed.</p>';localStorage.removeItem(CART_KEY);updateCartCount();request('/api/cart/clear',{method:'DELETE'}).catch(()=>{});button.disabled=true;return;} if(customer.payment_method==='quickteller'){if(message)message.textContent='Preparing Quickteller checkout…';const q=await request('/api/quickteller/initialize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customer,items:cart.map(item=>({productId:item.id,quantity:item.quantity}))})});const paymentForm=document.createElement('form');paymentForm.method='POST';paymentForm.action=q.checkout_url;Object.entries(q.fields).forEach(([key,value])=>{const input=document.createElement('input');input.type='hidden';input.name=key;input.value=String(value);paymentForm.appendChild(input);});document.body.appendChild(paymentForm);paymentForm.submit();return;} if(message)message.textContent='Connecting securely to Paystack…'; const payment=await request('/api/paystack/initialize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customer,items:cart.map(item=>({productId:item.id,quantity:item.quantity}))})}); if(payment.authorization_url)location.href=payment.authorization_url;else throw new Error('Payment provider did not return a checkout URL.');
      }catch(error){if(message)message.textContent=error.message;button.disabled=false;}
    });
  }
  function initVerifyToken(){
    if(!location.pathname.endsWith('/verify-email.html'))return;
    const token=new URLSearchParams(location.search).get('token');const form=$('#resendForm');const message=$('#formMessage');
    if(token){if(form)form.hidden=true;if(message)message.textContent='Verifying your email…';request('/api/auth/verify-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})}).then(data=>{if(message)message.textContent=data.message||'Email verified. You can now sign in.';if(form)form.hidden=true;}).catch(error=>{if(message)message.textContent=error.message;});}
  }
  function initResendVerification(){
    const form=$('#resendForm');if(!form)return;
    const email=new URLSearchParams(location.search).get('email');if(email&&form.elements.email)form.elements.email.value=email;
    form.addEventListener('submit',async e=>{e.preventDefault();const message=$('#formMessage');try{const result=await request('/api/auth/send-verification',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.elements.email.value.trim()})});if(message)message.textContent=result.message||'Verification email sent.';}catch(error){if(message)message.textContent=error.message;}});
  }
  function initPaymentReturn(){
    if(!location.pathname.endsWith('/payment-success.html'))return;
    const params=new URLSearchParams(location.search);const quicktellerRef=params.get('txnref');const reference=quicktellerRef||params.get('reference')||params.get('trxref');const message=$('#paymentMessage'),title=$('#paymentTitle');
    if(!reference){if(title)title.textContent='Payment reference missing';if(message)message.textContent='We could not identify this transaction.';return;}
    if(quicktellerRef&&params.get('status')==='confirmed'){if(title)title.textContent='Payment confirmed';if(message)message.textContent='Interswitch confirmed your payment. Reference: '+quicktellerRef;localStorage.removeItem(CART_KEY);updateCartCount();request('/api/cart/clear',{method:'DELETE'}).catch(()=>{});return;}
    request(quicktellerRef?'/api/quickteller/verify':'/api/paystack/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({reference})}).then(data=>{if(title)title.textContent='Payment confirmed';if(message)message.textContent='Your payment was verified. Order: '+(data.order_id||data.orderId||'confirmed');localStorage.removeItem(CART_KEY);updateCartCount();request('/api/cart/clear',{method:'DELETE'}).catch(()=>{});}).catch(error=>{if(title)title.textContent='Payment not confirmed';if(message)message.textContent=error.message;});
  }
  async function fillList(selector,path,mapper,empty){
    const host=$(selector);if(!host)return;
    try{const data=await request(path);const rows=Array.isArray(data)?data:(data.orders||data.products||data.users||data.messages||data.applications||[]);host.innerHTML=rows.length?rows.map(mapper).join(''):('<p class="muted">'+empty+'</p>');}
    catch(error){host.textContent=error.message;}
  }
  function initAccountAndManagement(){
    $('#sellerApplyForm')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,msg=$('#sellerApplyMessage');try{await request('/api/seller/apply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});msg.textContent='Application submitted. Our team will review it.';form.reset();}catch(error){msg.textContent=error.message;}});
    $('#sellerProductForm')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,msg=$('#sellerProductMessage');try{await request('/api/products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});msg.textContent='Product submitted for review.';form.reset();loadSellerProducts();}catch(error){msg.textContent=error.message;}});
    async function loadSellerProducts(){const host=$('#sellerProducts');if(!host)return;try{const data=await request('/api/products?mine=1');const rows=data.products||[];host.innerHTML=rows.length?rows.map(p=>'<p><strong>'+escapeHTML(p.name)+'</strong> · '+money(p.price)+' · '+escapeHTML(p.status)+'</p>').join(''):'<p class="muted">You have not submitted any products yet.</p>';}catch(error){host.textContent=error.message;}}
    loadSellerProducts();
    fillList('#ordersList','/api/orders/mine',o=>'<article class="panel"><strong>'+escapeHTML(o.order_number||o.id)+'</strong><p class="muted">'+escapeHTML(o.status)+' · '+escapeHTML(o.payment_status)+' · '+money(o.total)+'</p></article>','No orders yet.');
    fillList('#sellerOrders','/api/orders',o=>'<article class="panel"><strong>'+escapeHTML(o.order_number||o.id)+'</strong><p class="muted">'+escapeHTML(o.status)+' · '+escapeHTML(o.payment_status)+' · '+money(o.total)+'</p>'+(o.payment_status==='paid'&&o.status!=='delivered'?'<button data-order-status="'+escapeHTML(o.id)+'" data-status="'+(o.status==='shipping'?'delivered':'shipping')+'">'+(o.status==='shipping'?'Mark delivered':'Mark shipped')+'</button>':'')+'</article>','No orders for your products yet.');
    fillList('#adminOrders','/api/orders',o=>'<article class="panel"><strong>'+escapeHTML(o.order_number||o.id)+'</strong><p>'+escapeHTML(o.customer_name||'Customer')+' · '+escapeHTML(o.customer_phone||'')+'</p><p class="muted">'+escapeHTML(o.status)+' · '+escapeHTML(o.payment_status)+' · '+money(o.total)+'</p>'+(String(o.payment_reference||'').startsWith('DVLBT-')&&o.payment_status!=='paid'?'<button data-confirm-transfer="'+escapeHTML(o.id)+'">Confirm bank transfer received</button>':'')+(o.payment_status==='paid'&&o.status!=='delivered'?'<button data-order-status="'+escapeHTML(o.id)+'" data-status="'+(o.status==='shipping'?'delivered':'shipping')+'">'+(o.status==='shipping'?'Mark delivered':'Mark shipped')+'</button>':'')+'</article>','No orders yet.');
    fillList('#adminUsers','/api/users',u=>'<article class="panel"><strong>'+escapeHTML(u.name)+'</strong><p>'+escapeHTML(u.email)+' · '+escapeHTML(u.role)+'</p><select data-user-role="'+escapeHTML(u.id)+'"><option value="customer" '+(u.role==='customer'?'selected':'')+'>Customer</option><option value="seller" '+(u.role==='seller'?'selected':'')+'>Seller</option><option value="admin" '+(u.role==='admin'?'selected':'')+'>Admin</option></select></article>','No users found.');
    fillList('#messagesList','/api/messages',m=>'<article class="panel"><p>'+escapeHTML(m.body)+'</p><small class="muted">'+escapeHTML(m.created_at)+'</small></article>','No messages yet.');
    fillList('#adminMessages','/api/messages',m=>'<article class="panel"><strong>'+escapeHTML(m.name||m.email)+'</strong><p>'+escapeHTML(m.body)+'</p><small class="muted">'+escapeHTML(m.created_at)+'</small></article>','No messages yet.');
    fillList('#adminSellers','/api/seller/applications',a=>'<article class="panel"><strong>'+escapeHTML(a.business_name)+'</strong><p>'+escapeHTML(a.user_name)+' · '+escapeHTML(a.user_email)+'</p><p>'+escapeHTML(a.details)+'</p><p>Status: '+escapeHTML(a.status)+'</p>'+(a.status==='pending'?'<button data-seller-decision="'+escapeHTML(a.id)+'" data-status="approved">Approve</button> <button data-seller-decision="'+escapeHTML(a.id)+'" data-status="rejected">Reject</button>':'')+'</article>','No seller applications.');
    fillList('#adminProducts','/api/products',p=>'<article class="panel"><strong>'+escapeHTML(p.name)+'</strong><p>'+money(p.price)+' · '+escapeHTML(p.category)+' · stock '+escapeHTML(p.stock)+' · '+escapeHTML(p.status)+'</p>'+(p.status==='pending'?'<button data-product-status="'+escapeHTML(p.id)+'" data-status="active">Approve</button> <button data-product-status="'+escapeHTML(p.id)+'" data-status="rejected">Reject</button>':'')+'</article>','No products found.');
    fillList('#analyticsPanel','/api/analytics',()=>'', 'Analytics unavailable.').catch(()=>{});
    if($('#analyticsPanel'))request('/api/analytics').then(d=>{$('#analyticsPanel').innerHTML=Object.entries(d.stats||{}).map(([k,v])=>'<p><span>'+escapeHTML(k.replaceAll('_',' '))+'</span> <strong>'+escapeHTML(v)+'</strong></p>').join('');}).catch(e=>$('#analyticsPanel').textContent=e.message);
    if($('#apiStatus'))request('/api/session').then(d=>{$('#apiStatus').textContent=d.ok&&d.user?'Session active for '+d.user.email:'No active session';}).catch(e=>$('#apiStatus').textContent=e.message);
    if($('#referralCode'))request('/api/referrals').then(d=>{$('#referralCode').textContent='Code: '+d.referral_code+' · Successful referrals: '+d.referral_count+' · Link: '+location.origin+'/register.html?ref='+encodeURIComponent(d.referral_code);}).catch(e=>$('#referralCode').textContent=e.message);
    $('#messageForm')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,msg=$('#formMessage');try{await request('/api/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({body:form.elements.message.value})});msg.textContent='Message sent.';form.reset();}catch(error){msg.textContent=error.message;}});
    document.addEventListener('change',async e=>{const role=e.target.closest('[data-user-role]');if(role){try{await request('/api/users/role',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:role.dataset.userRole,role:role.value})});notify('User role updated');}catch(error){notify(error.message);}}});
    document.addEventListener('click',async e=>{const product=e.target.closest('[data-product-status]');const seller=e.target.closest('[data-seller-decision]');const transfer=e.target.closest('[data-confirm-transfer]');const orderStatus=e.target.closest('[data-order-status]');if(transfer){try{await request('/api/orders/confirm-transfer',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:transfer.dataset.confirmTransfer})});notify('Bank transfer confirmed');location.reload();}catch(error){notify(error.message);}}if(orderStatus){try{await request('/api/orders/status',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:orderStatus.dataset.orderStatus,status:orderStatus.dataset.status})});notify('Order status updated');location.reload();}catch(error){notify(error.message);}}if(product){try{await request('/api/products/status',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId:product.dataset.productStatus,status:product.dataset.status})});notify('Product status updated');fillList('#adminProducts','/api/products',p=>'<article class="panel"><strong>'+escapeHTML(p.name)+'</strong><p>'+money(p.price)+' · '+escapeHTML(p.status)+'</p></article>','No products found.');}catch(error){notify(error.message);}}if(seller){try{await request('/api/seller/application',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({applicationId:seller.dataset.sellerDecision,status:seller.dataset.status})});notify('Seller application updated');location.reload();}catch(error){notify(error.message);}}});
  }
  document.addEventListener('DOMContentLoaded',()=>{updateCartCount();initNavigation();loadProducts();initCart();initProductDetail();initAuthForms();initAccountAndManagement();initCheckout();initVerifyToken();initResendVerification();initPaymentReturn();const year=$('#year');if(year)year.textContent=new Date().getFullYear();});
})();
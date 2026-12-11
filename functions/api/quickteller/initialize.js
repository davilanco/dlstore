import { json, requireUser, body } from '../../lib/auth.js';
import { uid, fail } from '../../lib/api/common.js';

export async function onRequest({request,env}) {
  try {
    if (request.method !== 'POST') return json({error:'Method not allowed.'},405);
    const user=await requireUser(request,env);
    const account=await env.DB.prepare('SELECT email_verified_at FROM users WHERE id=?').bind(user.id).first();
    if(!account?.email_verified_at)return json({error:'Verify your email address before making payment.'},403);
    if (!env.QUICKTELLER_MERCHANT_CODE || !env.QUICKTELLER_PAY_ITEM_ID) return json({error:'Quickteller is not configured for this store.'},503);
    const data=await body(request);
    const items=Array.isArray(data.items)?data.items:[];
    if(!items.length||items.length>30)return json({error:'Your bag is empty or too large.'},400);
    let total=0;const lines=[];const quantities=new Map();
    for(const item of items){const id=String(item.productId||item.id||'').trim();const quantity=Number(item.quantity);if(!id||!Number.isSafeInteger(quantity)||quantity<1||quantity>20)return json({error:'Invalid product or quantity.'},400);const combined=(quantities.get(id)||0)+quantity;if(combined>20)return json({error:'Maximum quantity per product is 20.'},400);quantities.set(id,combined);}
    for(const [id,quantity] of quantities){const product=await env.DB.prepare("SELECT id,name,price,stock FROM products WHERE id=? AND lower(status) IN ('active','approved')").bind(id).first();if(!product||Number(product.stock)<quantity)return json({error:'A product is unavailable or has insufficient stock.'},409);total+=Number(product.price)*quantity;lines.push({...product,quantity});}
    const customer=data.customer||{};
    const name=String(customer.name||user.name||'').trim();
    const email=String(customer.email||user.email||'').trim();
    const phone=String(customer.phone||'').trim();
    const address=String(customer.address||'').trim();
    const city=String(customer.city||'').trim();
    const state=String(customer.state||'').trim();
    if(!name||!email||!phone||!address||!city||!state)return json({error:'Complete your name, email, phone and delivery address.'},400);
    const orderId=uid();
    const reference='DVLQ-'+crypto.randomUUID();
    const amount=Math.round(total*100);
    const statements=[env.DB.prepare("INSERT INTO orders(id,user_id,order_number,total,payment_status,payment_reference,status,customer_name,customer_email,customer_phone,delivery_address,delivery_city,delivery_state,note) VALUES(?,?,?,?,? ,? ,?,?,?,?,?,?,?,?)").bind(orderId,user.id,reference,total,'pending',reference,'pending',name.slice(0,100),email.slice(0,200),phone.slice(0,40),address.slice(0,500),city.slice(0,100),state.slice(0,100),'')];
    for(const item of lines) statements.push(env.DB.prepare('INSERT INTO order_items(id,order_id,product_id,product_name,unit_price,quantity) VALUES(?,?,?,?,?,?)').bind(uid(),orderId,item.id,item.name,item.price,item.quantity));
    await env.DB.batch(statements);
    const live=String(env.QUICKTELLER_MODE||'TEST').toUpperCase()==='LIVE';
    const checkoutUrl=live?'https://newwebpay.interswitchng.com/collections/w/pay':'https://newwebpay-sandbox.interswitchng.com/collections/w/pay';
    const redirect=new URL('/api/quickteller/callback',new URL(request.url).origin).href;
    return json({ok:true,checkout_url:checkoutUrl,fields:{merchant_code:env.QUICKTELLER_MERCHANT_CODE,pay_item_id:env.QUICKTELLER_PAY_ITEM_ID,site_redirect_url:redirect,txn_ref:reference,amount:String(amount),currency:'566',cust_name:name,cust_email:email,cust_id:user.id,cust_mobile_no:phone,pay_item_name:'Davilanco order',payment_response_type:'POST'}});
  } catch(error){return fail(error);}
}

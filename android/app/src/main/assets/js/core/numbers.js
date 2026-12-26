// Number parsing and formatting. Input may use Arabic or Persian digits; output is always 0-9.
const Numbers=(()=>{
  const latin=value=>String(value??'').replace(/[٠-٩۰-۹]/g,c=>
    String(c.charCodeAt(0)-(c.charCodeAt(0)>=0x06f0?0x06f0:0x0660)));
  const normalize=value=>latin(value).replace(/[٫,،]/g,'.');
  const parse=value=>Number(normalize(value))||0;
  const whole=value=>Math.round(parse(value)).toLocaleString('en-US');
  const decimal=value=>parse(value).toFixed(1);
  const quantity=value=>parse(value).toLocaleString('en-US',{maximumFractionDigits:2});
  const signed=value=>{const v=Math.round(value);return (v<0?'−':v>0?'+':'')+whole(Math.abs(v))};
  const clamp=(value,low,high)=>Math.min(high,Math.max(low,value));
  return {latin,normalize,parse,whole,decimal,quantity,signed,clamp};
})();

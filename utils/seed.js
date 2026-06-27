const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose  = require('mongoose');
const User      = require('../models/User');
const Product   = require('../models/Product');
const Coupon    = require('../models/Coupon');
const Settings  = require('../models/Settings');
const Category  = require('../models/Category');
const Attribute = require('../models/Attribute');

const seed = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected');

  await Promise.all([User,Product,Coupon,Settings,Category,Attribute].map(M => M.deleteMany()));
  console.log('🗑  Cleared');

  await User.create({ name:'Admin', email: process.env.ADMIN_EMAIL||'admin@libaas-e-farda.com', password: process.env.ADMIN_PASSWORD||'Admin@12345', role:'admin' });
  console.log('👤 Admin created');

  await Category.insertMany([
    { name:'Tops & Blouses',    slug:'tops',       icon:'👚', order:0, showInNav:true,  showInHome:true,  isActive:true },
    { name:'Trousers & Skirts', slug:'bottoms',    icon:'👗', order:1, showInNav:true,  showInHome:true,  isActive:true },
    { name:'Co-ord Sets',       slug:'sets',       icon:'✨', order:2, showInNav:true,  showInHome:true,  isActive:true },
    { name:'Outerwear',         slug:'outerwear',  icon:'🧥', order:3, showInNav:true,  showInHome:true,  isActive:true },
    { name:'Accessories',       slug:'accessories',icon:'💎', order:4, showInNav:false, showInHome:false, isActive:true },
  ]);
  console.log('📂 Categories seeded');

  await Attribute.insertMany([
    { name:'Size', slug:'size', type:'select', isRequired:true, isFilterable:true, isVariant:true, order:0,
      values:['XS','S','M','L','XL','XXL'].map((s,i)=>({label:s,value:s,isActive:true,order:i})) },
    { name:'Colour', slug:'colour', type:'color', isRequired:false, isFilterable:true, isVariant:true, order:1,
      values:[
        {label:'Ivory',color:'#F5F0E8',value:'ivory',isActive:true,order:0},
        {label:'Terracotta',color:'#C4622D',value:'terracotta',isActive:true,order:1},
        {label:'Charcoal',color:'#2D2D2D',value:'charcoal',isActive:true,order:2},
        {label:'Sage Green',color:'#8FAF8A',value:'sage',isActive:true,order:3},
        {label:'Dusty Rose',color:'#C9A0A0',value:'dusty-rose',isActive:true,order:4},
        {label:'Midnight Navy',color:'#1a2a4a',value:'midnight',isActive:true,order:5},
        {label:'Camel',color:'#C19A6B',value:'camel',isActive:true,order:6},
        {label:'White',color:'#FFFFFF',value:'white',isActive:true,order:7},
        {label:'Black',color:'#1a1a1a',value:'black',isActive:true,order:8},
      ]},
    { name:'Fabric', slug:'fabric', type:'select', isFilterable:true, order:2,
      values:['Premium Lawn','Pure Cotton','Chiffon','Linen Blend','Silk Blend','Viscose'].map((l,i)=>({label:l,value:l.toLowerCase().replace(/\s+/g,'-'),isActive:true,order:i})) },
    { name:'Sale', slug:'sale', type:'boolean', isFilterable:true, order:3, values:[] },
    { name:'Fit',  slug:'fit',  type:'select',  isFilterable:true, order:4,
      values:['Regular Fit','Relaxed Fit','Slim Fit','Oversized','A-Line'].map((l,i)=>({label:l,value:l.toLowerCase().replace(/\s+/g,'-'),isActive:true,order:i})) },
  ]);
  console.log('🏷  Attributes seeded');

  await Product.insertMany([
    { name:'Farda Wide-Leg Trousers', slug:'farda-wide-leg-trousers', category:'bottoms', price:3200, description:'The wide-leg silhouette is power dressing for the modest woman.', images:['https://images.unsplash.com/photo-1594938298603-c8148c4b4d0f?w=600&q=80'], sizes:['XS','S','M','L','XL','XXL'], colors:[{name:'Ivory',hex:'#F5F0E8'},{name:'Charcoal',hex:'#2D2D2D'}], stock:40, isFeatured:true, isNewArrival:false },
    { name:'Noor Longline Blazer', slug:'noor-longline-blazer', category:'outerwear', price:8500, salePrice:7200, description:'Authority without apology. The Noor blazer is your cheat code for any room.', images:['https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=600&q=80'], sizes:['XS','S','M','L','XL'], colors:[{name:'Midnight Navy',hex:'#1a2a4a'},{name:'Charcoal',hex:'#2D2D2D'}], stock:18, isFeatured:true, isNewArrival:true },
    { name:'Rozana Co-ord Set', slug:'rozana-coord-set', category:'sets', price:6800, description:'The Rozana is your Friday-to-office uniform.', images:['https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80'], sizes:['S','M','L','XL','XXL'], colors:[{name:'Sage Green',hex:'#8FAF8A'},{name:'Dusty Rose',hex:'#C9A0A0'}], stock:25, isFeatured:true, isNewArrival:true },
    { name:'Seher Chiffon Blouse', slug:'seher-chiffon-blouse', category:'tops', price:2800, salePrice:2200, description:'Light as a breath of air, the Seher drapes beautifully.', images:['https://images.unsplash.com/photo-1564584217132-2271feaeb3c5?w=600&q=80'], sizes:['XS','S','M','L','XL'], colors:[{name:'Ivory',hex:'#F5F0E8'},{name:'Terracotta',hex:'#C4622D'}], stock:35, isFeatured:true },
    { name:'Asma Linen Shirt Dress', slug:'asma-linen-shirt-dress', category:'sets', price:5500, description:'Your weekend piece that works Mondays too.', images:['https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=600&q=80'], sizes:['S','M','L','XL'], colors:[{name:'White',hex:'#FFFFFF'},{name:'Camel',hex:'#C19A6B'}], stock:20, isNewArrival:true },
    { name:'Raana Palazzo Pants', slug:'raana-palazzo-pants', category:'bottoms', price:3800, salePrice:3200, description:'The Raana palazzo floats. Lightweight, breathable, and elegant.', images:['https://images.unsplash.com/photo-1509631179647-0177331693ae?w=600&q=80'], sizes:['S','M','L','XL','XXL'], colors:[{name:'Black',hex:'#1a1a1a'},{name:'Ivory',hex:'#F5F0E8'}], stock:30 },
  ]);
  console.log('📦 Products seeded');

  await Coupon.insertMany([
    { code:'WELCOME10', type:'percentage', discount:10, value:10, minOrder:2000, isActive:true, usageLimit:100, expiresAt: new Date(Date.now()+90*24*60*60*1000) },
    { code:'FLAT500',   type:'fixed',      discount:500,value:500,minOrder:3000, isActive:true, usageLimit:50,  expiresAt: new Date(Date.now()+30*24*60*60*1000) },
    { code:'FARDA2026', type:'percentage', discount:15, value:15, minOrder:5000, isActive:true, usageLimit:200, expiresAt: new Date(Date.now()+180*24*60*60*1000) },
  ]);
  console.log('🏷  Coupons seeded (WELCOME10, FLAT500, FARDA2026)');

  const admin = await User.findOne({ role:'admin' });
  console.log('\n✅ Done!');
  console.log(`📧 Admin: ${admin.email}`);
  console.log(`🔑 Password: ${process.env.ADMIN_PASSWORD||'Admin@12345'}`);
  process.exit(0);
};

seed().catch(e => { console.error('❌', e.message); process.exit(1); });
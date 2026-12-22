// Sample restaurants. Replace with your partner restaurants. Each item id must be unique.
window.RESTAURANTS = [
  { id:"amma", name:"Amma's Kitchen", tag:"South Indian", items:[
    { id:"idli", name:"Idli plate", price:49, veg:true, emoji:"🍚" },
    { id:"curd", name:"Curd rice", price:59, veg:true, emoji:"🥣" },
    { id:"dosa", name:"Masala dosa", price:79, veg:true, emoji:"🫓" },
    { id:"pongal", name:"Ghee pongal", price:65, veg:true, emoji:"🍲" },
    { id:"vada", name:"Medu vada", price:45, veg:true, emoji:"🍩" } ] },
  { id:"roll", name:"Roll Corner", tag:"Rolls and wraps", items:[
    { id:"egg", name:"Egg roll", price:69, veg:false, emoji:"🌯" },
    { id:"wrap", name:"Paneer wrap", price:119, veg:true, emoji:"🌯" },
    { id:"croll", name:"Chicken roll", price:109, veg:false, emoji:"🌯" },
    { id:"vroll", name:"Veg roll", price:59, veg:true, emoji:"🥙" },
    { id:"fries", name:"French fries", price:79, veg:true, emoji:"🍟" } ] },
  { id:"biry", name:"Biryani House", tag:"Biryani", items:[
    { id:"vbir", name:"Veg biryani", price:99, veg:true, emoji:"🍛" },
    { id:"cbir", name:"Chicken biryani", price:139, veg:false, emoji:"🍗" },
    { id:"ebir", name:"Egg biryani", price:109, veg:false, emoji:"🥚" },
    { id:"pbir", name:"Paneer biryani", price:129, veg:true, emoji:"🍛" },
    { id:"c65", name:"Chicken 65", price:119, veg:false, emoji:"🍗" } ] },
  { id:"wok", name:"Campus Wok", tag:"Chinese", items:[
    { id:"vfr", name:"Veg fried rice", price:89, veg:true, emoji:"🍚" },
    { id:"cfr", name:"Chicken fried rice", price:119, veg:false, emoji:"🍚" },
    { id:"noodle", name:"Veg noodles", price:85, veg:true, emoji:"🍜" },
    { id:"manch", name:"Gobi manchurian", price:95, veg:true, emoji:"🥦" },
    { id:"momo", name:"Veg momos", price:75, veg:true, emoji:"🥟" } ] },
  { id:"slice", name:"Slice Stop", tag:"Pizza and burgers", items:[
    { id:"vburg", name:"Veg burger", price:69, veg:true, emoji:"🍔" },
    { id:"cburg", name:"Chicken burger", price:99, veg:false, emoji:"🍔" },
    { id:"pizza", name:"Margherita pizza", price:129, veg:true, emoji:"🍕" },
    { id:"sand", name:"Cheese sandwich", price:75, veg:true, emoji:"🥪" },
    { id:"pasta", name:"White sauce pasta", price:115, veg:true, emoji:"🍝" } ] },
  { id:"chai", name:"Chai Point", tag:"Snacks and drinks", items:[
    { id:"chai", name:"Chai and samosa", price:39, veg:true, emoji:"☕" },
    { id:"coffee", name:"Filter coffee", price:30, veg:true, emoji:"☕" },
    { id:"lassi", name:"Sweet lassi", price:45, veg:true, emoji:"🥛" },
    { id:"juice", name:"Fresh lime juice", price:35, veg:true, emoji:"🍋" },
    { id:"jamun", name:"Gulab jamun", price:40, veg:true, emoji:"🍮" } ] },
];
// need: people for the discount. deliveryMin: people for shared delivery.
window.RULES = { need: 6, deliveryMin: 5, minSpend: 70, cashback: 15, lowFee: 20 };

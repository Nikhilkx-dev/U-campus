'use strict';

const User     = require('../models/User');
const Vendor   = require('../models/Vendor');
const MenuItem = require('../models/MenuItem');
const AppError = require('../utils/AppError');
const { HTTP, ERROR_CODES } = require('../constants');

// ── getAllUsers ────────────────────────────────────────────────────────────
const getAllUsers = async ({ page = 1, limit = 50, role } = {}) => {
  const filter = role ? { role } : {};
  const skip   = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter).select('-otp -otpExpiry -otpAttempts -password -passwordResetToken -passwordResetExpiry')
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return { users, total, page, pages: Math.ceil(total / limit) };
};

// ── toggleUserStatus ───────────────────────────────────────────────────────
const toggleUserStatus = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  user.isActive = !user.isActive;
  await user.save({ validateBeforeSave: false });
  return { id: user._id, email: user.email, isActive: user.isActive };
};

// ── deleteUser ─────────────────────────────────────────────────────────────
const deleteUser = async (userId) => {
  const user = await User.findByIdAndDelete(userId);
  if (!user) throw new AppError('User not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  return { message: 'User deleted successfully.' };
};

// ── seedData ───────────────────────────────────────────────────────────────
const seedData = async () => {
  const VENDORS = [
    { outletId:'chai-nagri',    name:'Chai Nagri',       icon:'☕', category:'Chai',         tag:'Chai & Street Snacks',  prepTimeMins:8  },
    { outletId:'punjab13',      name:'Punjab 13',         icon:'🍛', category:'North Indian',  tag:'North Indian · Punjabi', prepTimeMins:15 },
    { outletId:'holy-scoop',    name:'Holy Scoop',        icon:'🍦', category:'Desserts',     tag:'Ice Cream & Desserts',   prepTimeMins:5  },
    { outletId:'bev-cafe',      name:'Bev Cafe',          icon:'☕', category:'Cafe',          tag:'Café & Bakery',          prepTimeMins:7  },
    { outletId:'sip-stop',      name:'Sip Stop',          icon:'🧃', category:'Juices',       tag:'Fresh Juices & Shakes',  prepTimeMins:6  },
    { outletId:'kulcha',        name:'House of Kulcha',   icon:'🫓', category:'North Indian', tag:'Kulcha & Chole',         prepTimeMins:10 },
    { outletId:'chaap-grill',   name:'Chaap & Grill',    icon:'🍢', category:'North Indian',  tag:'Chaap & Kebabs',         prepTimeMins:12 },
    { outletId:'south-circle',  name:'South Circle',      icon:'🥞', category:'South Indian', tag:'South Indian',           prepTimeMins:12 },
    { outletId:'china-box',     name:'China Box',         icon:'🍜', category:'Chinese',      tag:'Indo-Chinese',           prepTimeMins:10 },
    { outletId:'momos-hunter',  name:'Momos Hunter',      icon:'🥟', category:'Momos',        tag:'Momos & Dimsums',        prepTimeMins:8  },
    { outletId:'healthy-wave',  name:'Healthy Wave',      icon:'🥗', category:'Healthy',      tag:'Healthy & Protein',      prepTimeMins:10 },
    { outletId:'speedy-chow',   name:'Speedy Chow',       icon:'🍔', category:'Fast Food',    tag:'Fast Food & Snacks',     prepTimeMins:7  },
  ];

  for (const v of VENDORS)
    await Vendor.findOneAndUpdate({ outletId: v.outletId }, v, { upsert: true, new: true });

  const existingItems = await MenuItem.countDocuments();
  let itemsInserted = 0;

  if (existingItems === 0) {
    const ITEMS = [
      { outletId:'chai-nagri', name:'Masala Chai',         emoji:'☕', price:20,  type:'veg',    isPopular:true,  description:'Spiced tea with ginger & cardamom' },
      { outletId:'chai-nagri', name:'Cutting Chai',        emoji:'🫖', price:15,  type:'veg',    isPopular:true,  description:'Half-cup strong Mumbai street chai' },
      { outletId:'chai-nagri', name:'Samosa (2 pcs)',      emoji:'🥟', price:30,  type:'veg',    isPopular:true,  description:'Crispy potato pastry with chutney' },
      { outletId:'chai-nagri', name:'Bread Pakora',        emoji:'🍞', price:30,  type:'veg',    isPopular:false, description:'Battered fried bread with spiced potato' },
      { outletId:'chai-nagri', name:'Aloo Tikki',          emoji:'🥔', price:40,  type:'veg',    isPopular:true,  description:'Crispy potato patties with chutneys' },
      { outletId:'chai-nagri', name:'Vada Pav',            emoji:'🌯', price:30,  type:'veg',    isPopular:true,  description:'Mumbai spicy potato slider' },
      { outletId:'chai-nagri', name:'Pav Bhaji',           emoji:'🫓', price:70,  type:'veg',    isPopular:true,  description:'Spiced vegetable mash with buttered pav' },
      { outletId:'punjab13',   name:'Butter Chicken',      emoji:'🍗', price:160, type:'nonveg', isPopular:true,  description:'Tender chicken in creamy tomato butter gravy' },
      { outletId:'punjab13',   name:'Dal Makhani',         emoji:'🫘', price:110, type:'veg',    isPopular:true,  description:'Slow-cooked black lentils in buttery gravy' },
      { outletId:'punjab13',   name:'Paneer Tikka',        emoji:'🧀', price:140, type:'veg',    isPopular:true,  description:'Smoky grilled cottage cheese with peppers' },
      { outletId:'punjab13',   name:'Chicken Biryani',     emoji:'🍲', price:180, type:'nonveg', isPopular:true,  description:'Fragrant basmati with spiced chicken' },
      { outletId:'punjab13',   name:'Aloo Paratha',        emoji:'🥙', price:60,  type:'veg',    isPopular:true,  description:'Stuffed flatbread with butter & pickle' },
      { outletId:'punjab13',   name:'Chole Bhature',       emoji:'🎈', price:100, type:'veg',    isPopular:true,  description:'Spiced chickpeas with fluffy bhature' },
      { outletId:'punjab13',   name:'Sweet Lassi',         emoji:'🥛', price:50,  type:'veg',    isPopular:true,  description:'Thick sweet churned yoghurt drink' },
      { outletId:'holy-scoop', name:'Chocolate Sundae',    emoji:'🍫', price:90,  type:'veg',    isPopular:true,  description:'Rich chocolate ice cream with hot fudge' },
      { outletId:'holy-scoop', name:'Double Scoop',        emoji:'🍦', price:110, type:'veg',    isPopular:true,  description:'Any 2 flavours from 15 options' },
      { outletId:'holy-scoop', name:'Oreo Shake',          emoji:'🥤', price:120, type:'veg',    isPopular:true,  description:'Thick blended Oreo milkshake with cream' },
      { outletId:'holy-scoop', name:'Brownie + Ice Cream', emoji:'🍰', price:130, type:'veg',    isPopular:true,  description:'Warm fudge brownie with vanilla scoop' },
      { outletId:'holy-scoop', name:'Mango Kulfi',         emoji:'🥭', price:70,  type:'veg',    isPopular:true,  description:'Creamy frozen mango kulfi on a stick' },
      { outletId:'bev-cafe',   name:'Cold Coffee',         emoji:'☕', price:80,  type:'veg',    isPopular:true,  description:'Chilled espresso blended with milk & ice' },
      { outletId:'bev-cafe',   name:'Cappuccino',          emoji:'☕', price:80,  type:'veg',    isPopular:true,  description:'Double espresso with velvety steamed foam' },
      { outletId:'bev-cafe',   name:'Grilled Sandwich',    emoji:'🥪', price:70,  type:'veg',    isPopular:true,  description:'Toasted veggie & cheese sandwich' },
      { outletId:'bev-cafe',   name:'Matcha Latte',        emoji:'🍵', price:100, type:'veg',    isPopular:true,  description:'Japanese matcha with steamed milk' },
      { outletId:'sip-stop',   name:'Mango Lassi',         emoji:'🥭', price:60,  type:'veg',    isPopular:true,  description:'Thick Alphonso mango with yoghurt' },
      { outletId:'sip-stop',   name:'Sugarcane Juice',     emoji:'🌿', price:35,  type:'veg',    isPopular:true,  description:'Fresh pressed with ginger & lime' },
      { outletId:'sip-stop',   name:'Virgin Mojito',       emoji:'🫙', price:60,  type:'veg',    isPopular:true,  description:'Lime, fresh mint, soda & crushed ice' },
      { outletId:'kulcha',     name:'Amritsari Kulcha',    emoji:'🫓', price:80,  type:'veg',    isPopular:true,  description:'Butter kulcha stuffed with spiced paneer' },
      { outletId:'kulcha',     name:'Kulcha + Chole',      emoji:'🍽️', price:110, type:'veg',    isPopular:true,  description:'2 kulchas with tangy Amritsari chole' },
      { outletId:'chaap-grill',name:'Soya Chaap',          emoji:'🍢', price:120, type:'veg',    isPopular:true,  description:'Grilled marinated soya rolls with chutney' },
      { outletId:'chaap-grill',name:'Tandoori Chaap',      emoji:'🔥', price:130, type:'veg',    isPopular:true,  description:'Clay tandoor-cooked soya with smoky char' },
      { outletId:'chaap-grill',name:'Chicken Tikka',       emoji:'🍗', price:160, type:'nonveg', isPopular:true,  description:'Grilled marinated chicken in spiced yoghurt' },
      { outletId:'south-circle',name:'Masala Dosa',        emoji:'🥞', price:90,  type:'veg',    isPopular:true,  description:'Crispy golden crepe with spiced potato masala' },
      { outletId:'south-circle',name:'Idli Sambar',        emoji:'⬜', price:70,  type:'veg',    isPopular:false, description:'Steamed rice cakes with lentil sambar' },
      { outletId:'south-circle',name:'Filter Coffee',      emoji:'☕', price:40,  type:'veg',    isPopular:true,  description:'Authentic South Indian decoction' },
      { outletId:'south-circle',name:'South Thali',        emoji:'🍽️', price:150, type:'veg',    isPopular:true,  description:'Rice, sambar, rasam, 2 curries, papad, pickle' },
      { outletId:'china-box',  name:'Veg Fried Rice',      emoji:'🍚', price:100, type:'veg',    isPopular:true,  description:'Wok-tossed rice with mixed vegetables' },
      { outletId:'china-box',  name:'Hakka Noodles',       emoji:'🍜', price:100, type:'veg',    isPopular:true,  description:'Indo-Chinese stir-fried noodles' },
      { outletId:'china-box',  name:'Chicken Manchurian',  emoji:'🍗', price:150, type:'nonveg', isPopular:true,  description:'Crispy chicken in spicy soy-ginger sauce' },
      { outletId:'momos-hunter',name:'Steam Momos (6)',    emoji:'🥟', price:80,  type:'veg',    isPopular:true,  description:'Classic Tibetan steamed dumplings' },
      { outletId:'momos-hunter',name:'Fried Momos (6)',    emoji:'🔥', price:90,  type:'veg',    isPopular:true,  description:'Pan-fried crispy momos with spicy dip' },
      { outletId:'momos-hunter',name:'Chicken Steam',      emoji:'🍗', price:110, type:'nonveg', isPopular:true,  description:'Juicy minced chicken dumplings' },
      { outletId:'momos-hunter',name:'Jhol Momos',         emoji:'🍲', price:100, type:'veg',    isPopular:true,  description:'Steamed momos in spicy Nepali jhol soup' },
      { outletId:'healthy-wave',name:'Quinoa Bowl',        emoji:'🥗', price:150, type:'veg',    isPopular:true,  description:'Protein-rich quinoa with roasted veggies & tahini' },
      { outletId:'healthy-wave',name:'Protein Shake',      emoji:'💪', price:120, type:'veg',    isPopular:true,  description:'Whey + banana + oats + almond milk' },
      { outletId:'healthy-wave',name:'Grilled Chicken Bowl',emoji:'🍗',price:180, type:'nonveg', isPopular:true,  description:'Lean grilled chicken over quinoa' },
      { outletId:'speedy-chow', name:'Maggi Masala',       emoji:'🍜', price:50,  type:'veg',    isPopular:true,  description:'The legendary 2-minute noodles' },
      { outletId:'speedy-chow', name:'Veg Burger',         emoji:'🍔', price:90,  type:'veg',    isPopular:true,  description:'Crispy aloo tikki patty in a bun' },
      { outletId:'speedy-chow', name:'French Fries',       emoji:'🍟', price:60,  type:'veg',    isPopular:true,  description:'Golden shoestring fries with dips' },
      { outletId:'speedy-chow', name:'Chicken Burger',     emoji:'🍗', price:120, type:'nonveg', isPopular:true,  description:'Crispy fried chicken fillet in brioche' },
      { outletId:'speedy-chow', name:'Loaded Fries',       emoji:'🌋', price:90,  type:'veg',    isPopular:true,  description:'Fries with cheese sauce & jalapeños' },
    ];
    const res = await MenuItem.insertMany(ITEMS);
    itemsInserted = res.length;
  }

  return {
    message: `Seeded ${VENDORS.length} vendors. ${itemsInserted > 0 ? `Inserted ${itemsInserted} menu items.` : 'Menu items already exist.'}`,
    vendors: VENDORS.length,
    menuItems: itemsInserted || existingItems,
  };
};

module.exports = { getAllUsers, toggleUserStatus, deleteUser, seedData };

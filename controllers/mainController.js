const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const axios = require('axios');
const { User, Product, Cart, Order } = require('../models/Schemas');

// --- Utils ---
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

const sendEmail = async (email, subject, text) => {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.ethereal.email',
    port: 587,
    auth: {
      user: process.env.SMTP_USER || 'demo@ethereal.email',
      pass: process.env.SMTP_PASS || 'password'
    }
  });
  await transporter.sendMail({ from: '"Brand Store" <no-reply@brand.com>', to: email, subject, text });
};

// --- Auth Controllers ---
exports.registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const userExists = await User.findOne({ email });
    if (userExists) return res.status(400).json({ message: 'User already exists' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const user = await User.create({ name, email, password: hashedPassword });
    
    res.status(201).json({
      _id: user._id, name: user.name, email: user.email, token: generateToken(user._id)
    });
  } catch (error) { res.status(500).json({ message: error.message }); }
};

exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (user && (await bcrypt.compare(password, user.password))) {
      res.json({
        _id: user._id, name: user.name, email: user.email, token: generateToken(user._id)
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) { res.status(500).json({ message: error.message }); }
};

// --- Product Controllers ---
exports.getProducts = async (req, res) => {
  try {
    const { search, category, size, minPrice, maxPrice, page = 1, limit = 10 } = req.query;
    let query = {};
    if (search) query.$or = [{ name: { $regex: search, $options: 'i' } }, { description: { $regex: search, $options: 'i' } }];
    if (category) query.category = category;
    if (size) query.sizes = size;
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }
    const products = await Product.find(query).limit(limit * 1).skip((page - 1) * limit).exec();
    const count = await Product.countDocuments(query);
    res.json({ products, totalPages: Math.ceil(count / limit), currentPage: page, totalItems: count });
  } catch (error) { res.status(500).json({ message: error.message }); }
};

exports.getProductById = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (product) res.json(product);
  else res.status(404).json({ message: 'Product not found' });
};

// --- Cart Controllers ---
exports.getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    res.json(cart ? cart.items : []);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

exports.addToCart = async (req, res) => {
  try {
    const { productId, size, quantity } = req.body;
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    let cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }

    const itemIndex = cart.items.findIndex(p => p.product.toString() === productId && p.size === size);

    if (itemIndex > -1) {
      cart.items[itemIndex].quantity += quantity;
    } else {
      cart.items.push({ product: productId, size, quantity, priceAtTime: product.price });
    }

    await cart.save();
    res.json(cart.items);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

exports.removeFromCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (cart) {
      cart.items = cart.items.filter(item => item._id.toString() !== req.params.itemId);
      await cart.save();
      res.json(cart.items);
    } else {
      res.status(404).json({ message: "Cart not found" });
    }
  } catch (error) { res.status(500).json({ message: error.message }); }
};

exports.mergeGuestCart = async (req, res) => {
    try {
        const { guestItems } = req.body;
        if (!guestItems || !Array.isArray(guestItems) || guestItems.length === 0) {
            return res.status(200).json({ message: "No items to merge" });
        }
        let cart = await Cart.findOne({ user: req.user._id });
        if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });

        for (const guestItem of guestItems) {
            const product = await Product.findById(guestItem.productId);
            if(product) {
                const index = cart.items.findIndex(p => p.product.toString() === guestItem.productId && p.size === guestItem.size);
                if (index > -1) {
                    cart.items[index].quantity += guestItem.quantity;
                } else {
                    cart.items.push({
                        product: guestItem.productId,
                        size: guestItem.size,
                        quantity: guestItem.quantity,
                        priceAtTime: product.price
                    });
                }
            }
        }
        await cart.save();
        res.json(cart.items);
    } catch (error) { res.status(500).json({ message: error.message }); }
}

// --- Order Controllers ---
exports.checkout = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart || cart.items.length === 0) return res.status(400).json({ message: "Cart is empty" });

    let totalPrice = 0;
    const orderItems = cart.items.map(item => {
      totalPrice += item.priceAtTime * item.quantity;
      return {
        product: item.product._id,
        nameSnapshot: item.product.name,
        size: item.size,
        quantity: item.quantity,
        priceSnapshot: item.priceAtTime
      };
    });

    const order = await Order.create({
      user: req.user._id,
      items: orderItems,
      totalPrice,
      status: "Placed"
    });

    cart.items = [];
    await cart.save();

    const emailText = `Order ${order._id} confirmed!\nTotal: $${totalPrice}\nThanks for shopping!`;
    sendEmail(req.user.email, "Order Confirmation", emailText).catch(console.error);

    res.json(order);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

exports.seedProducts = async (req, res) => {
  try {
    await Product.deleteMany({});
    const { data } = await axios.get('https://fakestoreapi.com/products');
    const products = [];
    data.forEach(item => {
      let category = null;
      if (item.category === "men's clothing") category = "Men";
      else if (item.category === "women's clothing") category = "Women";
      if (category) {
        products.push({
          name: item.title, description: item.description, price: item.price,
          imageUrl: item.image, category: category, sizes: ["S", "M", "L", "XL"], inStock: true
        });
      }
    });
    await Product.insertMany(products);
    res.json({ message: `Seeded ${products.length} products (No Kids)` });
  } catch (error) { res.status(500).json({ message: error.message }); }
};
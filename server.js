const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const { User } = require('./models/Schemas');
const controllers = require('./controllers/mainController');

// --- Middleware ---
app.use(cors());
app.use(express.json());

// --- Custom Auth Middleware ---
const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
      next();
    } catch (error) {
      res.status(401).json({ message: 'Not authorized, token failed' });
    }
  } else {
    res.status(401).json({ message: 'Not authorized, no token' });
  }
};

// --- Routes ---
const router = express.Router();

// Auth
router.post('/auth/register', controllers.registerUser);
router.post('/auth/login', controllers.loginUser);

// Products
router.get('/products', controllers.getProducts);
router.get('/products/:id', controllers.getProductById);
router.post('/products/seed', controllers.seedProducts); // Dev only

// Cart
router.get('/cart', protect, controllers.getCart);
router.post('/cart', protect, controllers.addToCart);
router.delete('/cart/item/:itemId', protect, controllers.removeFromCart);
router.post('/cart/merge', protect, controllers.mergeGuestCart);

// Orders
router.post('/orders/checkout', protect, controllers.checkout);
router.get('/orders/my', protect, controllers.getMyOrders);

app.use('/api', router);

// --- DB & Server ---
const PORT = process.env.PORT || 5000;
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    console.log('MongoDB Connected');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch(err => console.error(err));
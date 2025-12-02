const mongoose = require('mongoose');
const dotenv = require('dotenv');
const axios = require('axios');

// Path relative to utils folder
const { Product } = require('./models/Schemas'); 
// OR if you run this from root backend folder: require('./models/Schemas')

dotenv.config(); 

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/clothingbrand';

const seedProducts = async () => {
  try {
    await mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log('MongoDB Connected...');

    // 1. Clear existing products
    await Product.deleteMany({});
    console.log('Old products cleared.');

    // 2. Fetch from Fake Store API
    const { data } = await axios.get('https://fakestoreapi.com/products');
    const products = [];

    // 3. Transform Data
    data.forEach(item => {
      let category = null;
      if (item.category === "men's clothing") category = "Men";
      else if (item.category === "women's clothing") category = "Women";

      if (category) {
        products.push({
          name: item.title,
          description: item.description,
          price: item.price,
          imageUrl: item.image,
          category: category,
          sizes: ["S", "M", "L", "XL"],
          inStock: true
        });
      }
    });

    // 5. Insert into DB
    await Product.insertMany(products);
    console.log(`Success! Seeded ${products.length} products (No Kids).`);
    
    process.exit();
  } catch (error) {
    console.error('Error seeding:', error);
    process.exit(1);
  }
};

seedProducts();
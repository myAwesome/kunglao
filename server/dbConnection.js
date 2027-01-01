'use strict';
const path = require('path');
const { Sequelize } = require('sequelize');

// Variables that are already set (e.g. exported by dev.sh) take precedence.
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { MYSQL_PASSWORD, MYSQL_PORT = '3307' } = process.env;

if (!MYSQL_PASSWORD) {
  throw new Error('MYSQL_PASSWORD is not set, see .env.dist');
}

//LOCAL CONNECTION
const sequelize = new Sequelize('eng', 'root', MYSQL_PASSWORD, {
  host: '127.0.0.1',
  port: Number(MYSQL_PORT),
  dialect: 'mysql',
});

const checkConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('Connection has been established successfully.');
  } catch (error) {
    console.error('Unable to connect to the database:', error);
  }
};

checkConnection();

module.exports = sequelize;

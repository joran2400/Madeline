// Configuration Metro (bundler Expo).
// Sous Windows, le dossier peut être ouvert avec une casse différente de la casse réelle
// (ex. « ufr » au lieu de « UFR »). Les liens npm du workspace pointent alors vers un chemin
// que Metro ne reconnaît pas. On travaille donc sur le chemin réel et on indique
// explicitement où trouver le paquet partagé @madeline/commun.
const fs = require('fs');
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const racineApp = fs.realpathSync.native(__dirname);
const config = getDefaultConfig(racineApp);

config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  '@madeline/commun': path.resolve(racineApp, '../../packages/commun'),
};

module.exports = config;

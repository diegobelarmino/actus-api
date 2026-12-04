'use strict';

const {
  normalizeJid,
  isLid,
  isGroup,
  isPhoneJid,
  isWhatsAppCdnUrl,
} = require('./jid');
const { fetchProfilePictureUrl, resolveLidToPn, isNoPhotoError } = require('./fetch-url');
const { downloadImage, extensionFor } = require('./download');
const { createMemoryStorage, createLocalStorage } = require('./storage');
const { createProfilePicService } = require('./service');

module.exports = {
  // jid helpers
  normalizeJid,
  isLid,
  isGroup,
  isPhoneJid,
  isWhatsAppCdnUrl,
  // fetch
  fetchProfilePictureUrl,
  resolveLidToPn,
  isNoPhotoError,
  // download
  downloadImage,
  extensionFor,
  // storage
  createMemoryStorage,
  createLocalStorage,
  // service
  createProfilePicService,
};

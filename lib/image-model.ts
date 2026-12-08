// Modele d'image OpenAI, surchargeable sans redeploiement de code via OPENAI_IMAGE_MODEL.
// gpt-image-1 a ete retire de l'API OpenAI (erreur 400 "model does not exist" le 2026-10-28).
// Partage entre la generation et son test quotidien, pour que le test porte sur le meme modele.
export const IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2';

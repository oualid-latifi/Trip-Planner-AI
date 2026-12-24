-- V6 : moteur IA interne - contexte de conversation (ville, durée, budget, intérêts, dernier itinéraire) rendu à chaque tour
ALTER TABLE ai_conversations ADD COLUMN context_json TEXT;

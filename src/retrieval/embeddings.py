import os
import json
from pathlib import Path
from sentence_transformers import SentenceTransformer
import chromadb
from src.ingestion import chunker


data_path= "data/processed/infosys-ar-24-chunks.json"

with open(data_path,"r",encoding="utf-8") as f:
    chunks=json.load(f)
model = SentenceTransformer("all-MiniLM-L6-v2")
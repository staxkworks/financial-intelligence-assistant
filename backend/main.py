import os
import sys
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List, Dict, Any

# Add project root to sys.path
root_dir = Path(__file__).resolve().parent.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))

from backend.assistant import generate_financial_answer
from financial_calculations.multi_year_comparison import (
    load_financial_data,
    extract_financial_metrics,
    build_comparison_table,
    calculate_yoy_and_trends
)

app = FastAPI(
    title="Financial Eval API",
    description="FastAPI backend for Infosys Financial Intelligence & Research Assistant",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatRequest(BaseModel):
    question: str
    financial_year: Optional[str] = None
    financial_years: Optional[List[str]] = None

@app.get("/")
def read_root():
    return {"status": "success", "message": "Financial Eval FastAPI backend is running successfully!"}

@app.post("/api/chat")
def chat_endpoint(req: ChatRequest):
    try:
        answer, citations = generate_financial_answer(
            user_question=req.question,
            financial_year=req.financial_year,
            financial_years=req.financial_years
        )
        return {
            "answer": answer,
            "citations": citations
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/comparison")
def get_comparison():
    try:
        raw_data = load_financial_data()
        metrics_data = extract_financial_metrics(raw_data)
        pivot_df, long_df = build_comparison_table(metrics_data)
        
        if pivot_df.empty:
            return {"pivot_table": [], "columns": [], "categories": []}
        
        columns = pivot_df.columns.tolist()
        records = pivot_df.to_dict(orient="records")
        categories = pivot_df["Category"].unique().tolist()
        
        return {
            "pivot_table": records,
            "columns": columns,
            "categories": categories
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/trends")
def get_trends():
    try:
        raw_data = load_financial_data()
        metrics_data = extract_financial_metrics(raw_data)
        _, long_df = build_comparison_table(metrics_data)
        
        if long_df.empty:
            return {"trends": [], "chart_data": [], "categories": []}
            
        trends = calculate_yoy_and_trends(long_df)
        chart_data = long_df.to_dict(orient="records")
        categories = long_df["Category"].unique().tolist()
        
        return {
            "trends": trends,
            "chart_data": chart_data,
            "categories": categories
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)

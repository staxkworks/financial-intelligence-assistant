import streamlit as st
import os
import json
import pandas as pd
import plotly.express as px
import sys
from pathlib import Path

# Add project root directory to sys.path so config, src, and financial_calculations can be imported
root_dir = Path(__file__).resolve().parent.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))

from openai import OpenAI
from config import GOOGLE_API_KEY, GOOGLE_BASE_URL, DEFAULT_MODELS, DEFAULT_TOP_K

st.set_page_config(
    page_title="Infosys Financial Intelligence & Research Assistant",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded"
)

st.markdown("""
    <style>
    .main-header {
        font-size: 2.2rem;
        color: #1E3A8A;
        font-weight: 700;
        margin-bottom: 0.5rem;
    }
    .sub-header {
        font-size: 1.1rem;
        color: #4B5563;
        margin-bottom: 2rem;
    }
    </style>
""", unsafe_allow_html=True)

try:
    from src.retrieval.search import hybrid_search
except ImportError:
    hybrid_search = None

try:
    from financial_calculations.multi_year_comparison import (
        load_financial_data,
        extract_financial_metrics,
        build_comparison_table,
        calculate_yoy_and_trends
    )
except ImportError:
    load_financial_data = None

def generate_financial_answer(user_question, financial_year=None, financial_years=None, top_k=8):
    api_key = os.getenv("GOOGLE_API_KEY")
    base_url = "https://generativelanguage.googleapis.com/v1beta/openai/"
    
    if not api_key:
        return "Error: GOOGLE_API_KEY environment variable is not set.", []
    
    client = OpenAI(api_key=api_key, base_url=base_url, max_retries=3, timeout=60.0)
    
    system_prompt = """
    You are an expert financial research assistant analyzing Infosys annual reports.
    Answer questions accurately using the provided context.
    Include the sources of information correctly and mention them, including page numbers and financial years.
    If exact figures are not explicitly mentioned but related financial details are present, synthesize the best possible answer based on context.
    If the answer is not fully available in the context, provide the closest relevant financial details found and state what is missing.
    Do not invent financial figures or facts.
    """
    
    if hybrid_search is not None:
        search_res = hybrid_search(user_query=user_question, top_k=top_k, financial_year=financial_year, financial_years=financial_years)
        docs = search_res.get("documents", [[]])[0]
        metadatas = search_res.get("metadatas", [[]])[0]
        
        # Fallback to unconstrained search if filtered search returned no docs
        if not docs and (financial_year or financial_years):
            search_res = hybrid_search(user_query=user_question, top_k=top_k, financial_year=None, financial_years=None)
            docs = search_res.get("documents", [[]])[0]
            metadatas = search_res.get("metadatas", [[]])[0]
    else:
        docs, metadatas = [], []

    if not docs:
        return "I could not find relevant financial information in the annual reports for your query. Please try asking a more specific question about revenue, net profit, cash flows, employees, or ESG metrics across Infosys annual reports.", []
    
    context_text = "\n\n".join([
        f"[Source: {m.get('source', 'Infosys Annual Report')}, Year: {m.get('financial_year', 'N/A')}, Page: {m.get('page_number', 'N/A')}]\n{doc}" 
        for doc, m in zip(docs, metadatas)
    ])
    
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"Context:\n{context_text}\n\nQuestion: {user_question}"}
    ]
    
    models_to_try = ["gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-1.5-flash"]
    last_error = None
    
    for model in models_to_try:
        try:
            response = client.chat.completions.create(model=model, messages=messages)
            return response.choices[0].message.content, metadatas
        except Exception as e:
            last_error = e
            continue
            
    return f"Error generating response from LLM: {str(last_error)}", metadatas


st.sidebar.markdown("### 🏢 Navigation")
app_mode = st.sidebar.radio(
    "Choose View",
    ["💬 Financial Chat Assistant", "📊 Multi-Year Comparison Tables", "📈 Interactive Financial Charts"]
)

st.sidebar.markdown("---")
st.sidebar.markdown("### ⚙️ Retrieval Filters")
selected_view_mode = st.sidebar.selectbox("Filter Scope", ["All Reports / Auto-detect", "Single Financial Year", "Multiple Financial Years"])

fy_filter = None
fys_filter = None

if selected_view_mode == "Single Financial Year":
    fy_filter = st.sidebar.selectbox("Select Year", ["FY2026", "FY2025", "FY2024"])
elif selected_view_mode == "Multiple Financial Years":
    selected_fys = st.sidebar.multiselect("Select Years", ["FY2024", "FY2025", "FY2026"], default=["FY2024", "FY2025", "FY2026"])
    if selected_fys:
        fys_filter = selected_fys

st.sidebar.markdown("---")
st.sidebar.info("💡 **Tip:** Ask specific questions about revenue, net profit, R&D expenses, cash flows, or segment results across Infosys annual reports.")

if app_mode == "💬 Financial Chat Assistant":
    st.markdown('<div class="main-header">💬 Financial Intelligence Chat Assistant</div>', unsafe_allow_html=True)
    st.markdown('<div class="sub-header">Ask questions across Infosys annual reports with precise year and page citations.</div>', unsafe_allow_html=True)

    if "messages" not in st.session_state:
        st.session_state.messages = [
            {"role": "assistant", "content": "Hello! I am your Infosys Financial Assistant. How can I help you analyze the annual reports today?"}
        ]

    for message in st.session_state.messages:
        with st.chat_message(message["role"]):
            st.markdown(message["content"])
            if "citations" in message and message["citations"]:
                with st.expander("📚 View Sources & Citations"):
                    for idx, cit in enumerate(message["citations"], 1):
                        st.markdown(f"""
                        **{idx}. {cit.get('source', 'Annual Report')}**  
                        - **Financial Year:** `{cit.get('financial_year', 'N/A')}`  
                        - **Page Number:** `{cit.get('page_number', 'N/A')}`
                        """)

    if prompt := st.chat_input("e.g., What was the total revenue and net profit for FY2025?"):
        st.session_state.messages.append({"role": "user", "content": prompt})
        with st.chat_message("user"):
            st.markdown(prompt)

        with st.chat_message("assistant"):
            with st.spinner("Searching annual reports and analyzing financials..."):
                try:
                    answer, citations = generate_financial_answer(
                        prompt, 
                        financial_year=fy_filter, 
                        financial_years=fys_filter
                    )
                except Exception as e:
                    answer = f"An error occurred while processing your request: {str(e)}"
                    citations = []

            st.markdown(answer)
            
            if citations:
                with st.expander("📚 View Sources & Citations"):
                    for idx, cit in enumerate(citations, 1):
                        st.markdown(f"""
                        **{idx}. {cit.get('source', 'Annual Report')}**  
                        - **Financial Year:** `{cit.get('financial_year', 'N/A')}`  
                        - **Page Number:** `{cit.get('page_number', 'N/A')}`
                        """)

            st.session_state.messages.append({
                "role": "assistant", 
                "content": answer, 
                "citations": citations
            })


elif app_mode == "📊 Multi-Year Comparison Tables":
    st.markdown('<div class="main-header">📊 Multi-Year Financial Comparison Tables</div>', unsafe_allow_html=True)
    st.markdown('<div class="sub-header">Compare key financial metrics across multiple years extracted from Infosys annual reports.</div>', unsafe_allow_html=True)

    if load_financial_data is not None:
        with st.spinner("Loading financial metrics dataset..."):
            try:
                raw_data = load_financial_data()
                metrics_data = extract_financial_metrics(raw_data)
                pivot_df, long_df = build_comparison_table(metrics_data)
            except Exception as e:
                st.error(f"Error loading financial data: {e}")
                pivot_df, long_df = pd.DataFrame(), pd.DataFrame()

        if not pivot_df.empty:
            categories = pivot_df["Category"].unique().tolist()
            selected_category = st.selectbox("Filter by Category", ["All Categories"] + categories)

            display_df = pivot_df.copy()
            if selected_category != "All Categories":
                display_df = display_df[display_df["Category"] == selected_category]

            st.markdown("### 📋 Financial Metrics Pivot Table")
            st.dataframe(display_df, use_container_width=True, hide_index=True)

            csv_data = display_df.to_csv(index=False).encode('utf-8')
            st.download_button(
                label="📥 Download Comparison Table as CSV",
                data=csv_data,
                file_name="infosys_financial_comparison.csv",
                mime="text/csv"
            )
        else:
            st.warning("No structured financial comparison data found. Please run the calculation backend scripts.")
    else:
        st.error("Financial comparison module could not be loaded.")

elif app_mode == "📈 Interactive Financial Charts":
    st.markdown('<div class="main-header">📈 Interactive Financial Metrics Charts</div>', unsafe_allow_html=True)
    st.markdown('<div class="sub-header">Visualize revenue, net profit, assets and expenses trends across financial years.</div>', unsafe_allow_html=True)

    if load_financial_data is not None:
        with st.spinner("Loading chart data..."):
            try:
                raw_data = load_financial_data()
                metrics_data = extract_financial_metrics(raw_data)
                _, long_df = build_comparison_table(metrics_data)
            except Exception as e:
                st.error(f"Error loading data for charts: {e}")
                long_df = pd.DataFrame()

        if not long_df.empty:
            categories = long_df["Category"].unique().tolist()
            selected_cat_chart = st.selectbox("Select Financial Category for Charting", categories)

            cat_df = long_df[long_df["Category"] == selected_cat_chart]

            if not cat_df.empty:
                fig = px.bar(
                    cat_df,
                    x="Financial_Year",
                    y="Value",
                    color="Metric",
                    barmode="group",
                    title=f"Infosys {selected_cat_chart} Comparison Across Years",
                    labels={"Value": "Amount (₹ Crore / Units)", "Financial_Year": "Financial Year"},
                    template="plotly_white"
                )
                fig.update_layout(legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1))
                st.plotly_chart(fig, use_container_width=True)

                st.markdown("### 📊 YoY Growth & Trend Highlights")
                trends = calculate_yoy_and_trends(cat_df)
                for t in trends:
                    with st.expander(f"{t['Metric']} — Trend: {t['Overall_Trend']}"):
                        if t['YoY_Changes']:
                            for y in t['YoY_Changes']:
                                pct = y['pct_change']
                                color_icon = "🟢" if pct and pct > 0 else "🔴"
                                st.markdown(f"- {y['from']} ➔ {y['to']}: **{pct}%** (Change: {y['diff']:,}) {color_icon}")
                        else:
                            st.markdown("Insufficient sequential year data for YoY calculation.")
            else:
                st.info("No data available for the selected category.")
        else:
            st.warning("No data found for plotting charts.")
    else:
        st.error("Financial comparison module could not be loaded.")

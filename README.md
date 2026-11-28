# Chat app (React + FastAPI + NVIDIA API)

## Backend
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # then put your NVIDIA_API_KEY inside
uvicorn main:app --reload --port 8000

## Frontend (new terminal)
cd frontend
npm install
npm run dev                 # opens http://localhost:5173

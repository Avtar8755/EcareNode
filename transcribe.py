# ==========================
# PYTHON - transcribe.py
# ==========================

import ssl
ssl._create_default_https_context = ssl._create_unverified_context

import whisper
import sys

model = whisper.load_model("small")

file_path = sys.argv[1]

result = model.transcribe(
    file_path,
    task="translate",
    temperature=0,
    best_of=1,
    beam_size=5
)

print(result["text"])
# import ssl
# ssl._create_default_https_context = ssl._create_unverified_context

# import whisper
# import sys

# # 🔥 better model
# model = whisper.load_model("small")

# file_path = sys.argv[1]

# # 🔥 auto language detect
# #result = model.transcribe(file_path)
# result = model.transcribe(
#     file_path,
#     language="en",
#     task="translate",
#     temperature=0,    
#     best_of=1,
#     beam_size=5
# )
# print(result["text"])

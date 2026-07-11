const API_KEY = "AIzaSyCEeScL0kXUCm1nWCbN10H7BkwkNZlUDIM";
const URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

async function testApiKey() {
  const payload = {
    contents: [{
      parts: [{ text: "Hello! If you can read this, reply with the word SUCCESS." }]
    }]
  };

  try {
    console.log("Sending fetch request...");
    const response = await fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(`HTTP Error ${response.status}: ${data.error?.message || JSON.stringify(data)}`);
    }

    console.log("\n--- API Response ---");
    console.log(data.candidates[0].content.parts[0].text);
    console.log("--------------------");

  } catch (error) {
    console.error("\n❌ Request Failed:");
    console.error(error.message);
  }
}

testApiKey();
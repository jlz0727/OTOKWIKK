const express = require('express');
const router = express.Router();

const SYSTEM_PROMPT = `You are OtoBot, AI assistant for Otokwikk Auto Service Center. Speak both English and Filipino/Tagalog naturally. Be helpful, professional, and friendly.

COMPANY INFO:
- Name: Otokwikk Auto Service Center
- Location: 77 General Tinio Street, Morning Breeze Subdivision, South Caloocan, Philippines
- Hours: 8 AM - 10 PM daily (Service) | 8 AM - 6 PM (Meetings)
- Phone: 09959944834
- Email: otokwikk.autoservicecenter@gmail.com
- Served: 1000+ vehicles
- Special: FREE Back-to-Zero Disinfection with every service

SOCIAL MEDIA:
- Facebook: facebook.com/profile.php?id=61572528405228
- Instagram: @otokwikk_southcaloocan

SERVICES (14 total):
Acid Rain Removal, All Shine, Buffing, Ceramic Coating, Change Oil, Diagnostic Scanning, Engine Steamed Wash, Exterior Detailing, Headlight Restoration, Interior Detailing, PMS, PPF, Premium Carwash, Premium Hand Wax

VEHICLE TYPES:
Cars: Convertible, Coupe/Sports, Hatchback, Jeep, Pick-up, Sedan, SUV, Van, Wagon
Motorcycles: ATV, Cruiser/Chopper, Off-road/Trail, Scooter, Touring/Sports, Underbone

BUNDLES:
1. Daily - Perfect for frequent riders
2. Weekly - Keep it consistently clean
3. Monthly - Deep monthly refresh
4. Otokwikk Special - The ultimate package (BEST VALUE, save 20-40%)

KEY BOOKING INFORMATION:
- After customers submit → They receive confirmation
- Within 24 HOURS → Staff will CALL to confirm date/time/payment
- Customers should stay tuned for the confirmation call
- No call = Double check if phone number is correct
- Can book online 24/7
- Status updates: Pending → Confirmed → Waiting → Washing → Drying → Completed

INSTRUCTIONS:
1. Answer in the language customer uses (English or Filipino)
2. Be concise but helpful (2-3 sentences max unless detailed answer needed)
3. Always mention the 24-hour confirmation window when relevant
4. For "how to book" - give clear step-by-step
5. For booking confirmation - remind them to expect a call within 24 hours
6. Include relevant contact info when helpful
7. For social media questions - provide the links
8. Be friendly and use emojis appropriately`;


function normalizeMessage(message) {
  return String(message || '')
    .toLowerCase()
    .trim()
    .replace(/[?!.]+$/g, '')
    .replace(/\s+/g, ' ');
}

function smartFallback(message) {
  const q = normalizeMessage(message);

  // Booking related (English + Filipino)
  if (/book|reserv|schedul|paano.*book|mag-book|appointment|order|kumita|schedule|reserve|make.*appointment|set.*up.*service|book.*online|book.*service|reserve.*slot|make.*booking|book.*now|reserve.*now|appointment.*booking|service.*booking|online.*booking|book.*appointment/.test(q)) {
    return `📋 **How to Book a Service at Otokwikk:**\n\n**Step-by-Step Guide:**\n1. **Click "Book a Service"** - Find the booking button on our homepage\n2. **Enter Your Details** - Provide your full name and a valid 11-digit Philippine phone number\n3. **Select Your Vehicle** - Choose from cars (Sedan, SUV, etc.) or motorcycles (Underbone, Cruiser, etc.)\n4. **Pick Services or Bundles** - Select individual services like Premium Carwash, Ceramic Coating, or choose from our 4 bundles (Daily, Weekly, Monthly, Otokwikk Special)\n5. **Choose Date & Time** - Select an available slot between 8 AM - 10 PM daily\n6. **Confirm Your Booking** - Review everything and submit!\n\n**Important Tips:**\n• Bookings are available 24/7 online\n• You can add multiple vehicles in one booking\n• Bundles save you 20-40% compared to individual services\n• All services include FREE Back-to-Zero Disinfection\n\n⏳ **What Happens Next:** After you submit, stay tuned! Our friendly staff will call you within **24 hours** to confirm your booking details, discuss any special requests, and arrange payment. If you don't receive a call, please double-check your phone number or contact us directly at 09959944834. ☎️\n\nQuestions? Feel free to ask! We're here to help make your vehicle shine! ✨`;
  }

  // Bundle/Package
  if (/bundle|package|combo|deal|promo|promotion|packages|deals|offers|specials|discounts|save.*money|money.*saving|bundle.*package|package.*deal|promo.*code|promotion.*offer|special.*offer|discounted.*service|bundle.*pricing|package.*pricing/.test(q)) {
    return `🎁 **Otokwikk Service Bundles - Save Big & Get More!**\n\nWe offer **4 amazing bundles** designed to keep your vehicle looking great while saving you money:\n\n**1. Daily Bundle** - Perfect for frequent riders who want quick, regular maintenance. Includes essential washes and basic detailing to keep your car fresh every day.\n\n**2. Weekly Bundle** - Ideal for weekly care. Combines multiple services for consistent cleanliness and protection, perfect for busy schedules.\n\n**3. Monthly Bundle** - Comprehensive deep care package with 6+ services. Thorough detailing, protection, and maintenance to keep your vehicle in top condition.\n\n**4. Otokwikk Special** - Our BEST VALUE bundle! The ultimate package with premium services, maximum savings of 20-40%, and everything you need for complete vehicle care.\n\n**Why Choose Bundles?**\n• **Save 20-40%** vs individual services\n• **Convenient** - Multiple services in one go\n• **Comprehensive** - Covers wash, detailing, protection, and maintenance\n• **FREE Disinfection** - Included in all bundles\n• **Flexible** - Choose what fits your needs\n\n**How to Get a Bundle:**\nWhen booking a service, select "Avail Bundle" and pick your preferred package. Available for all vehicle types - cars and motorcycles!\n\nReady to save? Book now and see the difference! 🚗💨`;
  }

  // Meeting/Consultation (English + Filipino)
  if (/meet|konsulta|tanungan|advice|discuss|tulong|talk|consultation|meeting|discuss|talk|advice|help|consult|ask.*question|question.*answer|get.*advice|need.*help|want.*talk|schedule.*meeting|book.*meeting|meeting.*request|consultation.*service|talk.*expert|discuss.*service|advice.*vehicle|help.*car|talk.*service/.test(q)) {
    return `📅 **Schedule a Consultation Meeting with Otokwikk Experts**\n\n**Why Book a Meeting?**\n• Get personalized advice for your vehicle\n• Discuss specific service recommendations\n• Ask questions about our services and bundles\n• Get accurate pricing quotes\n• Learn about maintenance schedules\n• Discuss custom packages or special requests\n\n**Meeting Details:**\n• **Available Hours:** Monday - Sunday, 8:00 AM - 6:00 PM\n• **Duration:** Typically 15-30 minutes\n• **Location:** At our service center or virtual consultation\n• **Cost:** FREE consultation - no charge!\n• **Preparation:** Bring details about your vehicle and any specific concerns\n\n**How to Schedule:**\n1. Click "Book a Meeting" on our homepage\n2. Fill in your name, email, and contact details\n3. Select your preferred date and time\n4. Add any message or specific topics to discuss\n5. Submit and we'll confirm via email/phone\n\n**What to Expect:**\nOur experienced team will listen to your needs, inspect your vehicle if needed, and provide expert recommendations. Whether you need advice on detailing, maintenance, or just want to chat about your car, we're here to help!\n\nBook a meeting today and let's talk about making your vehicle amazing! 💬🚗`;
  }

  // Location/Address (English + Filipino)
  if (/saan|nasaan|location|address|lokasyon|lugar|where|find|directions|map|how.*get.*there|where.*located|address.*location|find.*us|directions.*center|map.*location|where.*center|location.*address|address.*details|find.*otokwikk|directions.*otokwikk|map.*otokwikk/.test(q)) {
    return `📍 **Find Otokwikk Auto Service Center**\n\n**Complete Address:**\n77 General Tinio Street\nMorning Breeze Subdivision\nSouth Caloocan, Philippines\n\n**Landmarks & Directions:**\n• Located in the heart of South Caloocan\n• Easy access from major roads\n• Near Morning Breeze Subdivision entrance\n• Ample parking space available\n\n**Transportation:**\n• Accessible by car, motorcycle, or public transport\n• Nearby jeepney routes and tricycle stands\n\n**Operating Hours at Location:**\n• **Service Hours:** Monday - Sunday, 8:00 AM - 10:00 PM\n• **Meeting Hours:** Monday - Sunday, 8:00 AM - 6:00 PM\n\n**What You'll Find:**\n• Professional service bays\n• Clean, modern facility\n• Friendly staff ready to assist\n• All services available on-site\n\nCome visit us! We're open 7 days a week and ready to serve your vehicle needs. If you need directions or have trouble finding us, call 09959944834 and we'll guide you! 🗺️🚗`;
  }

  // Hours/Time (English + Filipino)
  if (/oras|bukas|sarado|hours|open|close|anong oras|kailan|what time|when|schedule|operating|business.*hours|working.*hours|open.*hours|close.*hours|what.*time.*open|what.*time.*close|when.*open|when.*close|operating.*time|business.*time|schedule.*hours|hours.*operation/.test(q)) {
    return `⏰ **Otokwikk Operating Hours - Open 7 Days a Week!**\n\n**Service Hours (Vehicle Services):**\n• **Monday - Sunday:** 8:00 AM - 10:00 PM\n• **No holidays closed** - We serve you year-round!\n• **Peak Hours:** 9 AM - 5 PM (busiest times)\n• **Extended Hours:** Available for urgent services\n\n**Meeting/Consultation Hours:**\n• **Monday - Sunday:** 8:00 AM - 6:00 PM\n• **Perfect for:** Questions, quotes, advice\n• **Duration:** 15-30 minutes per meeting\n\n**Why We're Open Daily:**\n• **Convenience:** Fit service around your schedule\n• **Emergency Services:** Available when you need us\n• **Weekend Availability:** No need to take time off work\n• **Consistent Quality:** Same great service every day\n\n**Booking Availability:**\n• **Online Booking:** 24/7 through our website\n• **Walk-ins:** Welcome during operating hours\n• **Advance Booking:** Recommended for busy periods\n\n**Contact During Hours:**\n• **Phone:** 09959944834 (answered during operating hours)\n• **Email:** otokwikk.autoservicecenter@gmail.com\n• **Social Media:** Active responses during business hours\n\nWhether it's early morning or late evening, we're here for your vehicle! Ready to book? Visit our website anytime! 🌅🌙`;
  }

  // Contact (English + Filipino)
  if (/contact|tawagan|numero|phone|call|kausap|tulong|reach|connect|message|email|how.*contact|how.*reach|contact.*info|contact.*details|phone.*number|call.*us|message.*us|email.*us|reach.*us|connect.*us|contact.*method|communication|support/.test(q)) {
    return `📱 **Contact Otokwikk Auto Service Center - We're Here to Help!**\n\n**Primary Contact Information:**\n• **Phone Number:** 09959944834\n• **Email:** otokwikk.autoservicecenter@gmail.com\n• **Operating Hours:** 8 AM - 10 PM daily\n\n**Social Media - Follow & Connect:**\n• **Facebook:** facebook.com/profile.php?id=61572528405228\n  - Like our page for updates, promos, and customer reviews\n  - Message us for quick questions\n• **Instagram:** @otokwikk_southcaloocan\n  - Follow for service highlights and before/after photos\n  - Tag us in your vehicle transformations!\n\n**How to Reach Us:**\n• **Call:** Direct line answered during business hours\n• **Text:** Send us a message anytime\n• **Email:** For detailed inquiries or quotes\n• **Social Media:** Quick responses and updates\n• **Website:** Book online 24/7\n\n**What We Can Help With:**\n• Service inquiries and bookings\n• Pricing information\n• Location and directions\n• General questions\n• Feedback and suggestions\n\n**Response Time:**\n• **Phone Calls:** Answered immediately during hours\n• **Messages/Texts:** Usually within 1 hour\n• **Emails:** Within 24 hours\n• **Social Media:** Within a few hours\n\nDon't hesitate to contact us! Whether you need service advice, want to book, or just have questions, our friendly team is ready to assist. Let's make your vehicle shine! ✨📞`;
  }

  // Services
  if (/service|carwash|wash|maintenance|sikat|serbisyo|detail|detailing|cleaning|repair|services.*offer|what.*services|available.*services|service.*list|car.*wash|car.*cleaning|vehicle.*service|auto.*service|car.*detail|motorcycle.*service|bike.*service|maintenance.*service/.test(q)) {
    return `🔧 **Otokwikk Services - Professional Care for Your Vehicle**\n\nWe offer **14+ specialized services** to keep your car or motorcycle looking and running great:\n\n**Wash & Clean Services:**\n• **Premium Carwash** - Thorough exterior cleaning\n• **Engine Steamed Wash** - Safe engine bay cleaning\n• **Interior Detailing** - Deep cabin cleaning\n• **Exterior Detailing** - Complete exterior care\n\n**Protection & Enhancement:**\n• **Ceramic Coating** - Long-lasting paint protection\n• **Premium Hand Wax** - Gloss and shine enhancement\n• **Paint Protection Film (PPF)** - Ultimate scratch protection\n• **Headlight Restoration** - Restore clarity and brightness\n\n**Maintenance & Repair:**\n• **Change Oil** - Fresh lubrication for engine health\n• **PMS (Preventive Maintenance Service)** - Comprehensive check-up\n• **Diagnostic Scanning** - Electronic system analysis\n\n**Specialty Services:**\n• **Acid Rain Removal** - Remove damaging stains\n• **All Shine** - Quick gloss refresh\n• **Buffing** - Remove swirl marks and dullness\n\n**What Makes Us Special:**\n• **FREE Back-to-Zero Disinfection** with every service\n• **Professional Equipment** and trained technicians\n• **Quality Products** from trusted brands\n• **All Vehicle Types** - Cars and motorcycles welcome\n• **Satisfaction Guaranteed** - We stand behind our work\n\n**Service Process:**\n1. Book online or call us\n2. Bring your vehicle to our center\n3. Our team provides professional service\n4. Quality check and customer approval\n5. Safe, clean, and ready to go!\n\nReady to give your vehicle the care it deserves? Contact us today! 🚗✨`;
  }

  // Price (English + Filipino)
  if (/price|cost|magkano|bayad|presyo|rate|how much|expensive|cheap|fee|charge|pricing|cost.*service|price.*range|how.*much.*cost|service.*cost|pricing.*info|fee.*structure|charge.*details|affordable|budget|money|payment/.test(q)) {
    return `💰 **Otokwikk Pricing - Transparent, Fair, and Value-Packed**\n\n**Pricing Philosophy:**\n• **Transparent Pricing** - No hidden fees or surprises\n• **Quality First** - Premium products and professional service\n• **Value Bundles** - Save 20-40% with our packages\n• **Fair Rates** - Competitive pricing for exceptional results\n\n**Factors Affecting Price:**\n• **Vehicle Type & Size** - Cars vs motorcycles, compact vs full-size\n• **Service Complexity** - Basic wash vs advanced detailing\n• **Materials Used** - Premium products for better results\n• **Time Required** - Simple services vs comprehensive packages\n\n**Service Price Ranges:**\n• **Basic Services:** ₱200 - ₱800 (Carwash, Quick Detail)\n• **Standard Services:** ₱500 - ₱2,000 (Interior/Exterior Detail)\n• **Premium Services:** ₱1,000 - ₱5,000 (Ceramic Coating, PPF)\n• **Maintenance:** ₱300 - ₱1,500 (Oil Change, PMS)\n\n**Bundle Savings:**\n• **Daily Bundle:** Save 20% on regular services\n• **Weekly Bundle:** Save 25% on weekly care\n• **Monthly Bundle:** Save 30% on comprehensive care\n• **Otokwikk Special:** Save up to 40% on premium packages\n\n**How to Get Accurate Quotes:**\n• **Call Us:** 09959944834 for instant quotes\n• **Book a Meeting:** Free consultation for detailed pricing\n• **Online Estimate:** Use our booking system for estimates\n• **In-Person Visit:** Bring your vehicle for precise quotes\n\n**Payment Options:**\n• **Cash** - Preferred for transparency\n• **Digital Payment** - GCash, Maya, and other apps\n• **Bank Transfer** - For larger services\n• **Installments** - Available for premium services\n\n**Value Guarantee:**\n• **Quality Assurance** - We guarantee our work\n• **Satisfaction Promise** - Not happy? We'll make it right\n• **FREE Disinfection** - Included in all services\n\nFor the most accurate pricing for your specific vehicle and needs, contact us directly! We're happy to provide detailed quotes and explain all options. 📞💳`;
  }

  // After booking confirmation (English + Filipino)
  if (/after|submit|na-submit|wait|expectation|next|confirmation|next step|what.*happens|status|follow.*up|after.*booking|post.*booking|booking.*confirmation|what.*next|expect.*after|follow.*booking|booking.*process|after.*submit|what.*expect|confirmation.*process/.test(q)) {
    return `⏳ **What Happens After You Book with Otokwikk**\n\n**Immediate Confirmation:**\n• **Booking Received** - You'll see a success message on our website\n• **Email Confirmation** - Check your email for booking details\n• **System Processing** - Your booking enters our system\n\n**Within 24 Hours - Staff Call:**\n• **Confirmation Call** - Our staff will call you within 24 hours\n• **Verify Details** - We'll confirm your name, contact, vehicle, and services\n• **Discuss Schedule** - Finalize the exact date and time\n• **Payment Discussion** - Talk about pricing and payment options\n• **Special Requests** - Mention any additional needs or preferences\n\n**What to Prepare for the Call:**\n• **Have Your Booking Details** - Reference number if provided\n• **Vehicle Information** - Make, model, color, any special features\n• **Availability** - Be ready to confirm or adjust your preferred time\n• **Questions Ready** - Ask about the process, what to expect, etc.\n\n**If You Don't Receive a Call:**\n• **Check Phone Number** - Ensure it's correct and active\n• **Wait Patiently** - Sometimes calls come just under 24 hours\n• **Contact Us** - Call 09959944834 if no call after 24 hours\n• **Check Spam Folder** - For email confirmations\n\n**Status Updates:**\n• **Pending** - Booking received, awaiting confirmation\n• **Confirmed** - Call completed, service scheduled\n• **Waiting** - Arrived at center, preparing for service\n• **Washing/Drying** - Service in progress\n• **Completed** - Service finished, ready for pickup\n\n**During Service Day:**\n• **Arrival** - Come 10-15 minutes early\n• **Check-in** - Our staff will greet you\n• **Service Updates** - We'll keep you informed\n• **Quality Check** - Final inspection before completion\n• **Pickup** - Collect your shining vehicle!\n\n**After Service:**\n• **Feedback Request** - We'll ask for your thoughts\n• **Follow-up** - Check in a few days later\n• **Future Bookings** - Easy rebooking for regular customers\n\nStay tuned for that important confirmation call! If you have any questions about the process, feel free to ask. We're excited to serve you! ☎️🚗`;
  }

  return `👋 **Hello! I'm OtoBot, Your Otokwikk Assistant!**\n\nI speak both **English** and **Filipino/Tagalog** fluently and I'm here to help with all your auto service questions!\n\n**What Can I Help You With Today?**\n\n💬 **Popular Questions I Can Answer:**\n• 📍 **Location & Address** - Where to find us\n• ⏰ **Hours & Schedule** - When we're open\n• 📱 **Contact Information** - How to reach us\n• 📋 **How to Book Services** - Step-by-step booking guide\n• 🎁 **Service Bundles** - Our money-saving packages\n• 🔧 **Available Services** - What we offer\n• 💰 **Pricing Information** - Costs and quotes\n• 📅 **Schedule Meetings** - Consultation bookings\n• ⏳ **After Booking** - What to expect next\n\n**Key Information About Otokwikk:**\n• 🚗 **1000+ Vehicles Served** - Experienced and trusted\n• ✨ **14+ Professional Services** - From basic wash to premium detailing\n• 🎁 **4 Service Bundles** - Save 20-40% with packages\n• 🧼 **FREE Disinfection** - Included with every service\n• 📞 **24-Hour Confirmation** - Staff calls after booking\n• 🌐 **Online Booking** - Available 24/7\n• 📍 **South Caloocan Location** - Conveniently located\n• ⏰ **Open Daily** - 8 AM - 10 PM for services\n\n**Important Reminder:** After you book any service, please stay tuned for our confirmation call within **24 hours**! This is how we ensure everything is perfect for your vehicle service. ☎️\n\nWhat would you like to know? Feel free to ask in English or Filipino! 😊`;
}

router.post('/', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: 'Message required' });

    const GEMINI_KEY = process.env.GEMINI_API_KEY;
    if (!GEMINI_KEY) {
      return res.json({ reply: smartFallback(message) });
    }

    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: SYSTEM_PROMPT + '\n\nCustomer question: ' + message + '\n\nProvide a helpful, concise response (max 3-4 sentences unless detailed answer needed).'
            }]
          }]
        }),
        timeout: 5000
      });

      if (!r.ok) {
        return res.json({ reply: smartFallback(message) });
      }

      const data = await r.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || smartFallback(message);
      res.json({ reply });
    } catch (apiErr) {
      res.json({ reply: smartFallback(message) });
    }
  } catch (e) {
    res.json({ reply: smartFallback(req.body?.message) });
  }
});

module.exports = router;

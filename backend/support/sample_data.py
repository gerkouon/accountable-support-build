"""The words behind the sample data. All names are made up."""

TEAM = ["Alex Morgan", "Jordan Ellis", "Sofia Marin", "Kwame Mensah"]

# Organization, industry, main contact, job title (docs/intent.md).
CUSTOMERS = [
    ("Harbor & Pine", "Hospitality", "Sam Carter", "Owner"),
    ("Lantern Hotels", "Hospitality", "Elena Petrova", "Head of Operations"),
    ("Cobalt Ridge Roofing", "Construction", "Owen Walsh", "Managing Director"),
    ("Northlight Dental", "Healthcare", "Priya Nair", "Practice Manager"),
    ("Quarry Lane Brewing", "Food and drink", "Ben Adler", "Co-founder"),
    ("Kestrel Freight", "Logistics", "Jonas Weber", "Operations Director"),
    ("Fernhill Veterinary", "Healthcare", "Marcus Bell", "Practice Owner"),
    ("Bluebird Bakery", "Food and drink", "Ines Moreau", "Founder"),
    ("Saltmarsh Studio", "Professional services", "Noah Kim", "Creative Director"),
    ("Oakhaven Care", "Healthcare", "Grace Lindqvist", "Finance Director"),
    ("Stonebridge Accounting", "Professional services", "Aisha Rahman", "Partner"),
    ("Tallgrass Foods", "Food and drink", "Tomás Reyes", "Supply Chain Manager"),
    ("Greyfriars Property", "Real estate", "Daniel Osei", "Portfolio Manager"),
    ("Juniper Health", "Healthcare", "Hannah Okafor", "Chief Operating Officer"),
    ("Brightwater Solar", "Energy", "Ana Costa", "General Manager"),
    ("Marlowe Insurance", "Financial services", "Li Wei", "IT Director"),
    ("Pennant Sports Club", "Education and leisure", "Leo Marsh", "Club Manager"),
    ("Willow Creek Schools", "Education and leisure", "Fatima Haddad", "Business Manager"),
    ("Ironwood Joinery", "Manufacturing", "Ruth Adeyemi", "Owner"),
    ("Foxglove Interiors", "Retail", "Maya Lund", "Showroom Manager"),
    ("Copperline Electric", "Construction", "Carlos Vega", "Operations Manager"),
    ("Summit Trail Outfitters", "Retail", "Nora Hale", "Head of Ecommerce"),
    ("Alder & Finch Legal", "Professional services", "Yuki Tanaka", "Office Manager"),
    ("Redwood Print", "Manufacturing", "Peter Novak", "Plant Manager"),
]

# Key, title, category, body.
ARTICLES = [
    (
        "password",
        "Resetting a user's password",
        "Accounts",
        "Check who is asking before you reset anything. Only the account holder or their manager can request it.\n\nOpen the admin panel, find the user and choose Send reset link. The link works for one hour. If the email doesn't arrive, check the spam folder and confirm the address on the account.",
    ),
    (
        "lockout",
        "Unlocking a locked account",
        "Accounts",
        "Accounts lock after five failed sign-ins. Unlock the account from the admin panel, then ask the user to sign out of old sessions on phones and tablets, which often keep trying the old password.",
    ),
    (
        "newstarter",
        "Setting up a new starter",
        "Accounts",
        "Ask for the start date, job title and who they should copy access from. Create the account, add it to the right groups and set up two-step sign-in with the user on their first day.",
    ),
    (
        "email",
        "Email isn't sending or arriving",
        "Email",
        "Ask whether one person or everyone is affected. Check the mail service status page, then the mailbox size. Send a test message and read any bounce message, which usually names the cause.",
    ),
    (
        "printer",
        "Printer shows as offline",
        "Hardware",
        "Check power, paper and the network cable. Print the printer's network page and compare its address with the one set on the computer. Clear the print queue and restart the print service.",
    ),
    (
        "wifi",
        "Wi-Fi keeps dropping",
        "Network",
        "Find out where and when it drops. Check the access point's log, its firmware version and how many devices are connected. Move busy devices to a wired connection where possible.",
    ),
    (
        "vpn",
        "Connecting to the VPN from home",
        "Network",
        "Install the VPN app and sign in with your work account. Approve the two-step prompt. If it connects but shared drives are missing, disconnect, restart the app and connect again.",
    ),
    (
        "booking",
        "Fixing double bookings",
        "Booking system",
        "Check whether both bookings came from the same channel. Look at the calendar sync log for delays. Contact the guest or patient who booked second, then turn off the faulty sync until it is fixed.",
    ),
    (
        "ordering",
        "Online orders not reaching the kitchen or warehouse",
        "Online ordering",
        "Confirm the order appears in the admin panel. If it does, restart the ticket printer or screen. If it doesn't, check the payment provider's webhook log for failed deliveries.",
    ),
    (
        "payments",
        "Card payments failing at checkout",
        "Online ordering",
        "Check the payment provider's status page first. Then look at the decline codes. If all cards fail, the API key may have expired.",
    ),
    (
        "portal",
        "Patient portal sign-in problems",
        "Patient portal",
        "Confirm the patient's email matches the record. Send a new invitation. Ask them to use an up to date browser and to allow cookies.",
    ),
    (
        "backup",
        "Restoring a file from backup",
        "Data",
        "Ask for the file name, folder and the last date it was correct. Restore to a separate folder first and let the customer check it before replacing anything.",
    ),
    (
        "phishing",
        "What to do after clicking a suspicious link",
        "Security",
        "Disconnect the device from the network. Change the password from another device and end all sessions. Check for new mail forwarding rules, then run a full scan.",
    ),
    (
        "slow",
        "A computer has become slow",
        "Hardware",
        "Check free disk space, memory use and programs that start with the computer. Install pending updates and restart. If it is more than five years old, talk about replacing it.",
    ),
    (
        "support",
        "What your support plan covers",
        "Support plans",
        "The plan covers the systems we installed or maintain, during the term of the agreement. New features and new hardware are quoted separately. Response targets depend on the priority of the ticket.",
    ),
]

_FIELDS = ("subject", "article", "message", "reply", "note", "answer", "fix")
# One topic per line, fields separated by |. An empty article means none fits.
TOPICS = [
    dict(zip(_FIELDS, line.split("|"), strict=True))
    for line in """\
Can't sign in after password change|password|I changed my password this morning and now nothing lets me in.|Sorry about that. I have sent you a reset link, which works for one hour.|Old password may be saved on their phone.|The link arrived and I can sign in on my laptop.|Signed you out of the old sessions, so your phone will ask for the new password.
Account locked for a member of staff|lockout|One of our team is locked out and has a full day of work waiting.|I have unlocked the account. Could they try again now?|Five failed sign-ins from a tablet.|They are in, but it locked again after lunch.|The tablet still had the old password. It is updated and the account has stayed open.
New starter needs an account on Monday|newstarter|We have someone starting on Monday. Can you set them up like the rest of the office?|Happy to. Who should their access match, and what is their job title?|Check there is a spare licence.|Same as our office coordinator, please.|The account is ready and the welcome details are with their manager.
Remove access for someone who has left||A colleague left on Friday. Please close their accounts.|I will disable the accounts today. Who should receive their email?|Keep the mailbox for 30 days.|Forward it to me for now.|Accounts are disabled and email forwards to you.
Emails to one supplier keep bouncing|email|Every message to our main supplier comes back as undelivered.|Can you forward me one of the bounce messages?|Looks like an SPF record problem.|Forwarded it just now.|The supplier's filter rejected an old mail record. We corrected it and a test arrived.
Mailbox says it is full|email|Outlook says my mailbox is full and I can't send anything.|I can turn on archiving, which moves older mail out without deleting it.|Mailbox at 99 percent.|Yes please, go ahead.|Archiving is on and you have plenty of space again.
Shared inbox missing on one laptop|email|The shared inbox has gone from my laptop. It is still on my colleague's.|I will add it back. Please close and reopen your mail app in ten minutes.|Permission group was changed last week.|Still not there after reopening.|Your account had dropped out of the group. It is back and the inbox shows.
Front desk printer is offline|printer|The printer at the front desk says offline and we need it for check-ins.|Is there a light flashing on the printer? A photo of the panel would help.|Probably picked up a new address after the power cut.|Steady green light, but the computer still says offline.|The printer had a new network address. I fixed the address so it won't move again.
Labels printing at the wrong size|printer|Our labels print tiny in one corner since yesterday.|The paper size has probably reset. Can I connect to that computer at two?|Driver update reset the defaults.|Two is fine.|Set the label size as the default and printed a good test label.
Wi-Fi drops in the meeting room|wifi|Video calls keep cutting out in the meeting room.|Does it happen at particular times of day?|That access point is on old firmware.|Mostly mid afternoon when the office is full.|Updated the access point and moved it away from the metal cabinet.
No internet across the whole site|wifi|Nothing is connecting anywhere in the building.|I am checking the router from our side now. Are the lights on it lit?|Provider reports a fault in the area.|The internet light is red.|The provider fixed a line fault. All devices are back online.
Card machine loses connection||The card machine keeps saying no network at busy times.|Let's put it on its own network. I can do that this afternoon.|Guest Wi-Fi is crowding it.|Good, before the evening if you can.|The card machine now has its own network and has stayed connected.
VPN won't connect from home|vpn|I am working from home and the VPN just spins.|Which message do you see when it stops?|Their certificate expired yesterday.|It says the server could not be verified.|Installed the new certificate and you are connected.
Shared drive is missing|vpn|The shared drive has disappeared from my computer.|Are you in the office or connected from home?|Mapping script failed at sign-in.|In the office.|Reconnected the drive and fixed the sign-in script.
Two guests booked into the same slot|booking|We have two bookings for the same time again. This is embarrassing.|I am sorry. Which two bookings are they?|Calendar sync was 40 minutes behind.|The 6pm ones for Saturday.|The sync had stalled. It is running every five minutes again and we added an alert.
Confirmation emails not reaching customers|booking|People say they book but never get a confirmation.|Can you give me one booking where this happened?|Sending domain needs verifying again.|Yesterday's first booking of the day.|Confirmations are sending again and I resent the ones that were missed.
Change opening hours on the booking page|booking|Our winter hours start next week. Can you update the booking page?|Of course. Please send me the new hours.|Also check the holiday closures.|Nine to five, closed Sundays.|The booking page now shows the winter hours.
Online orders not showing on the kitchen screen|ordering|Orders are being paid for but nothing shows on the screen.|I am looking at it now. Please check orders in the admin panel meanwhile.|Webhook returning errors since 7am.|I can see them in the panel.|Restarted the order service and the missed orders came through.
Checkout rejects all cards|payments|Customers can't pay. Every card is refused.|I am on it. Are you able to take orders by phone for the next hour?|API key expired overnight.|Yes, we can do that.|Replaced the expired key and a test payment went through.
Discount code not working|ordering|The code on our flyers is refused at checkout.|What is the code, and what error do people see?|Start date set a month late.|It says the code is not valid yet.|The start date was wrong. The code works now.
Add a new product category to the shop||We are launching a new range and need a category for it.|Happy to. What should it be called and which products go in it?|Small change, covered by the plan.|Call it Seasonal. I will send the list.|The category is live with your products in it.
Stock levels are out of date on the website||The website shows items in stock that we sold weeks ago.|I will compare the site with your stock sheet today.|Nightly import has been failing silently.|The blue range is the worst.|The nightly import is running again and stock matches.
Patient can't get into the portal|portal|A patient has tried three times to sign in and can't.|Please confirm the email address we hold for them.|Address on record has a typo.|They say it ends in a different spelling.|Corrected the address and sent a new invitation. They are signed in.
Appointment reminders sent twice||Patients are getting every reminder twice.|I have paused reminders while I check why.|Two scheduled jobs after the upgrade.|Thank you, please turn them back on when safe.|Removed the duplicate job and reminders are back on.
Export of patient appointments needed|portal|Can we get last quarter's appointments as a spreadsheet?|Yes. Which columns do you need?|Leave out clinical notes.|Date, clinician and appointment type.|The spreadsheet is in your shared folder.
Deleted a folder by mistake|backup|Someone deleted the whole contracts folder. Can we get it back?|Yes. When was it last there?|Backup from last night is good.|Yesterday afternoon.|Restored from last night's backup and you have checked the files.
Spreadsheet is corrupted|backup|Our pricing spreadsheet will not open and says it is damaged.|I will restore yesterday's copy to a separate folder for you to check.|Saved while the laptop lost power.|That copy opens but misses this morning's changes.|Recovered this morning's version from the autosave.
Backup failure warning|backup|We got an email saying last night's backup failed.|I will run it by hand and check the disk.|Backup disk nearly full.|Should we be worried?|Cleared old copies, added space and last night's backup succeeded.
Clicked a link in a suspicious email|phishing|I clicked a link and typed my password before I realised.|Please change your password from another device now. I will end all your sessions.|Check for forwarding rules.|Done. I used my phone.|No forwarding rules or unusual sign-ins found. Two-step sign-in is now on.
Strange emails sent from our address|phishing|Clients say they got an invoice from us that we never sent.|Please don't pay or reply to anything. I am checking your sign-in logs.|Spoofed, not a compromised account.|Three clients have mentioned it.|The messages were faked from outside. We tightened the mail records to block them.
Laptop very slow to start|slow|My laptop takes ten minutes to start in the morning.|Can I connect over lunch to look?|Disk almost full.|Yes, I am out from twelve to one.|Cleared space and turned off startup programs. It now starts in under a minute.
Screen flickering on a workstation|slow|One screen flickers all day and it is giving people headaches.|Could you swap the cable with a neighbouring screen and see if it follows?|Spare monitor in our store if needed.|It follows the screen, not the cable.|Replaced the screen under warranty.
Need a quote for new laptops|support|We would like to replace four laptops in the new year.|I can quote for that. Do they need to run anything special?|Pass to account manager.|Just the usual office apps.|The quote is in your inbox.
Question about what our plan covers|support|Is setting up a second office covered by our support plan?|New sites are quoted separately, but ongoing support for them can join your plan.|Renewal due in spring.|Could you send a rough price?|Sent a price for the setup and the added monthly support.
Software licence renewal reminder||We had a warning that a licence runs out soon. Is that handled?|I will check the date and renew it.|Renewal is billed to them.|It mentions the design software.|The licence is renewed for another year.
Phone system drops calls||Callers get cut off after a couple of minutes.|Is it every call, or only some handsets?|Router setting closes idle connections.|Seems to be all of them.|Changed a router setting and test calls stayed up.
Website shows a security warning||Our website says the connection is not private.|I am renewing the certificate now.|Auto renewal failed.|Customers are calling about it.|The certificate is renewed and renewal is automatic again.
Update the address on our website||We have moved. Please change the address on the site.|Send me the new address and I will update it.|Also the map pin.|Sent in a separate email.|Address and map are updated.""".splitlines()
]

RATING_COMMENTS = {
    1: ["It took far too long and we lost a day.", "I had to chase this more than once."],
    2: ["Fixed in the end, but slowly.", "I was not kept up to date."],
    3: ["Sorted, though it took a while.", "Fine."],
    4: ["Good help, thank you.", "Clear explanation and it works."],
    5: ["Quick and friendly. Thank you.", "Exactly what we needed.", "Sorted before lunch, brilliant."],
}

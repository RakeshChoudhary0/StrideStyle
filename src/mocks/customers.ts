import type { Address, Favorite, User } from "@/types";

const customerProfiles: Array<{
  name: string;
  city: string;
  state: string;
  pincode: string;
  locality: string;
}> = [
  { name: "Aarav Sharma", city: "Mumbai", state: "Maharashtra", pincode: "400050", locality: "Bandra West, Pali Hill" },
  { name: "Diya Nair", city: "Bengaluru", state: "Karnataka", pincode: "560038", locality: "Indiranagar, 100 Feet Road" },
  { name: "Rohan Deshmukh", city: "Pune", state: "Maharashtra", pincode: "411004", locality: "Deccan Gymkhana, FC Road" },
  { name: "Ananya Iyer", city: "Chennai", state: "Tamil Nadu", pincode: "600020", locality: "Adyar, Gandhi Nagar" },
  { name: "Kabir Malhotra", city: "New Delhi", state: "Delhi", pincode: "110016", locality: "Hauz Khas Enclave" },
  { name: "Meera Joshi", city: "Mumbai", state: "Maharashtra", pincode: "400018", locality: "Worli Sea Face" },
  { name: "Vikramaditya Rao", city: "Hyderabad", state: "Telangana", pincode: "500033", locality: "Jubilee Hills, Road No. 36" },
  { name: "Ishita Chatterjee", city: "Kolkata", state: "West Bengal", pincode: "700029", locality: "Ballygunge, Hindustan Park" },
  { name: "Arjun Kulkarni", city: "Pune", state: "Maharashtra", pincode: "411001", locality: "Koregaon Park, Lane 6" },
  { name: "Sanya Kapoor", city: "Gurugram", state: "Haryana", pincode: "122002", locality: "DLF Phase 2, Cyber Hub Road" },
  { name: "Siddharth Menon", city: "Bengaluru", state: "Karnataka", pincode: "560095", locality: "Koramangala 4th Block" },
  { name: "Priya Patel", city: "Ahmedabad", state: "Gujarat", pincode: "380015", locality: "Satellite, Jodhpur Cross Road" },
  { name: "Devansh Verma", city: "New Delhi", state: "Delhi", pincode: "110048", locality: "Greater Kailash II" },
  { name: "Tanvi Kulkarni", city: "Mumbai", state: "Maharashtra", pincode: "400053", locality: "Andheri West, Lokhandwala" },
  { name: "Aditya Bansal", city: "Jaipur", state: "Rajasthan", pincode: "302001", locality: "C-Scheme, Ashok Marg" },
  { name: "Rhea Fernandes", city: "Mumbai", state: "Maharashtra", pincode: "400005", locality: "Colaba, Shahid Bhagat Singh Rd" },
  { name: "Nikhil Reddy", city: "Hyderabad", state: "Telangana", pincode: "500081", locality: "Madhapur, HITEC City" },
  { name: "Kavya Krishnan", city: "Bengaluru", state: "Karnataka", pincode: "560001", locality: "Lavelle Road, Shanthala Nagar" },
  { name: "Harshvardhan Singh", city: "Chandigarh", state: "Chandigarh", pincode: "160017", locality: "Sector 17-E, Plaza Lane" },
  { name: "Nandini Bose", city: "Kolkata", state: "West Bengal", pincode: "700019", locality: "Park Street, Camac Street" },
  { name: "Pranav Shetty", city: "Mumbai", state: "Maharashtra", pincode: "400076", locality: "Powai, Hiranandani Gardens" },
  { name: "Zoya Khan", city: "New Delhi", state: "Delhi", pincode: "110017", locality: "Saket, J-Block" },
  { name: "Karanveer Gill", city: "Chandigarh", state: "Chandigarh", pincode: "160009", locality: "Sector 9-D" },
  { name: "Aishwarya Pillai", city: "Kochi", state: "Kerala", pincode: "682020", locality: "Panampilly Nagar" },
  { name: "Yashwant Gokhale", city: "Pune", state: "Maharashtra", pincode: "411038", locality: "Kothrud, Paud Road" },
  { name: "Shruti Agarwal", city: "Bengaluru", state: "Karnataka", pincode: "560078", locality: "JP Nagar 2nd Phase" },
  { name: "Omkar Patil", city: "Navi Mumbai", state: "Maharashtra", pincode: "400703", locality: "Vashi, Sector 17" },
  { name: "Tara Sengupta", city: "Mumbai", state: "Maharashtra", pincode: "400026", locality: "Breach Candy, Bhulabhai Desai Rd" },
  { name: "Reyansh Saxena", city: "Noida", state: "Uttar Pradesh", pincode: "201301", locality: "Sector 15A" },
  { name: "Neha Bhatia", city: "New Delhi", state: "Delhi", pincode: "110024", locality: "Defence Colony" },
  { name: "Varun Krishnan", city: "Chennai", state: "Tamil Nadu", pincode: "600004", locality: "Mylapore, Luz Church Rd" },
  { name: "Pallavi Deshpande", city: "Pune", state: "Maharashtra", pincode: "411014", locality: "Viman Nagar" },
  { name: "Manav Mehta", city: "Surat", state: "Gujarat", pincode: "395007", locality: "Piplod, Dumas Road" },
  { name: "Aditi Rathore", city: "Indore", state: "Madhya Pradesh", pincode: "452001", locality: "Vijay Nagar" },
  { name: "Kunal Chawla", city: "Mumbai", state: "Maharashtra", pincode: "400049", locality: "Juhu Tara Road" },
  { name: "Simran Kaur", city: "Bengaluru", state: "Karnataka", pincode: "560043", locality: "Kalyan Nagar, HRBR Layout" },
  { name: "Rishabh Tiwari", city: "Lucknow", state: "Uttar Pradesh", pincode: "226010", locality: "Gomti Nagar, Vibhuti Khand" },
  { name: "Maya Subramanian", city: "Hyderabad", state: "Telangana", pincode: "500034", locality: "Banjara Hills, Road No. 12" },
  { name: "Tejaswini Kulkarni", city: "Mumbai", state: "Maharashtra", pincode: "400014", locality: "Dadar East, Hindu Colony" },
  { name: "Samarth Bhardwaj", city: "New Delhi", state: "Delhi", pincode: "110070", locality: "Vasant Kunj, Sector B" },
];

export const initialUsers: User[] = customerProfiles.map((profile, idx) => {
  const num = idx + 1;
  const createdDaysAgo = 380 - idx * 8;
  const createdAt = new Date(Date.now() - createdDaysAgo * 86400000);
  const isVerified = idx % 7 !== 0;
  const emailName = profile.name.toLowerCase().replace(/\s+/g, ".");
  const phoneSuffix = String(70100 + idx * 713).slice(0, 5);
  return {
    id: `cust-${num}`,
    name: profile.name,
    phone: `+91 98${String(100 + idx * 3).slice(0, 3)} ${phoneSuffix}`,
    email: `${emailName}@gmail.com`,
    isVerified,
    verifiedTime: isVerified ? new Date(createdAt.getTime() + 3600000) : null,
    createdAt,
    updatedAt: createdAt,
  };
});

export const initialAddresses: Address[] = customerProfiles.flatMap((profile, idx) => {
  const num = idx + 1;
  const userId = `cust-${num}`;
  const createdAt = initialUsers[idx].createdAt;
  const primary: Address = {
    id: `addr-${num}-1`,
    userId,
    fullName: profile.name,
    addressLine1: `${12 + idx}, ${profile.locality}`,
    addressLine2: `Near Urban Square Plaza`,
    city: profile.city,
    state: profile.state,
    pincode: profile.pincode,
    country: "India",
    phone: initialUsers[idx].phone,
    type: "home",
    isDefault: true,
    createdAt,
    updatedAt: createdAt,
  };

  if (idx % 3 === 0) {
    const secondary: Address = {
      id: `addr-${num}-2`,
      userId,
      fullName: profile.name,
      addressLine1: `WeWork / Studio Tower B, Floor ${(idx % 6) + 2}`,
      addressLine2: `Business District, ${profile.city}`,
      city: profile.city,
      state: profile.state,
      pincode: profile.pincode,
      country: "India",
      phone: initialUsers[idx].phone,
      type: "work",
      isDefault: false,
      createdAt,
      updatedAt: createdAt,
    };
    return [primary, secondary];
  }
  return [primary];
});

export const initialFavorites: Favorite[] = [
  { id: "fav-1", userId: "cust-1", productId: "par-1", createdAt: new Date("2026-11-12T10:00:00Z") },
  { id: "fav-2", userId: "cust-1", productId: "par-4", createdAt: new Date("2026-11-18T14:20:00Z") },
  { id: "fav-3", userId: "cust-2", productId: "par-3", createdAt: new Date("2026-11-20T09:10:00Z") },
  { id: "fav-4", userId: "cust-2", productId: "par-9", createdAt: new Date("2026-11-25T16:40:00Z") },
  { id: "fav-5", userId: "cust-3", productId: "par-2", createdAt: new Date("2026-12-01T12:00:00Z") },
  { id: "fav-6", userId: "cust-4", productId: "par-7", createdAt: new Date("2026-12-02T11:30:00Z") },
  { id: "fav-7", userId: "cust-5", productId: "par-1", createdAt: new Date("2026-12-04T15:15:00Z") },
  { id: "fav-8", userId: "cust-5", productId: "par-8", createdAt: new Date("2026-12-05T18:05:00Z") },
];

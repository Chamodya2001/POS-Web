// config.js
const config = {
  pos_api_url:
    import.meta.env.VITE_POS_API_URL ||
    import.meta.env.VITE_OAT_API_URL ||
    'http://localhost:5005',

  azure_ad_config: {
    apis: {
      POS: {
        name: "POS_API",
      },
    },
  },
};

export default config;


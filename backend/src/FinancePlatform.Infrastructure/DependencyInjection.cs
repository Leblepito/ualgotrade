using FinancePlatform.Application.Interfaces;
using FinancePlatform.Infrastructure.Indicators;
using FinancePlatform.Infrastructure.Services;
using Microsoft.Extensions.DependencyInjection;

namespace FinancePlatform.Infrastructure
{
    public static class DependencyInjection
    {
        public static IServiceCollection AddInfrastructure(this IServiceCollection services)
        {
            // CoinGecko provider — 10s timeout to prevent thread starvation
            services.AddHttpClient<CoinGeckoMarketDataProvider>(client =>
            {
                client.Timeout = System.TimeSpan.FromSeconds(10);
            });
            // Binance provider — primary market data, 10s timeout
            services.AddHttpClient<IMarketDataProvider, BinanceMarketDataProvider>(client =>
            {
                client.Timeout = System.TimeSpan.FromSeconds(10);
            });
            services.AddHttpClient<ICryptoService, CryptoService>(client =>
            {
                client.Timeout = System.TimeSpan.FromSeconds(10);
            });
            
            services.AddScoped<ISupportResistanceService, SupportResistanceService>();
            services.AddScoped<IElliottWaveService, ElliottWaveService>();
            services.AddScoped<IMarketStructureService, MarketStructureService>();
            services.AddScoped<ISmaService, SmaService>();
            services.AddScoped<IRsiService, RsiService>();
            
            services.AddScoped<ISignalGeneratorService, SignalGeneratorService>();
            services.AddScoped<ITradeSimulatorService, TradeSimulatorService>();
            services.AddScoped<IConfluenceService, ConfluenceService>();
            services.AddScoped<IBacktestEngineService, BacktestEngineService>();
            
            return services;
        }
    }
}

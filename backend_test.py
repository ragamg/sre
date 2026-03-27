#!/usr/bin/env python3
"""
Red Mantis SRE Platform Backend API Testing
Tests all critical API endpoints with demo credentials
"""

import requests
import sys
import json
import time
from datetime import datetime

class RedMantisAPITester:
    def __init__(self, base_url="https://reliability-ai-2.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_base = f"{base_url}/api"
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        
        # Demo credentials from review request
        self.demo_credentials = {
            "sre": {"email": "sre@redmantis.io", "password": "demo123"},
            "commander": {"email": "commander@redmantis.io", "password": "demo123"}
        }

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
            self.failed_tests.append({"test": name, "error": details})

    def make_request(self, method, endpoint, data=None, expected_status=200):
        """Make API request with error handling"""
        url = f"{self.api_base}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=headers, timeout=30)
            else:
                return False, f"Unsupported method: {method}"

            success = response.status_code == expected_status
            if success:
                try:
                    return True, response.json()
                except:
                    return True, response.text
            else:
                return False, f"Status {response.status_code}: {response.text[:200]}"

        except requests.exceptions.Timeout:
            return False, "Request timeout (30s)"
        except requests.exceptions.ConnectionError:
            return False, "Connection error - backend may be down"
        except Exception as e:
            return False, f"Request error: {str(e)}"

    def test_health_check(self):
        """Test basic health endpoints"""
        print("\n🔍 Testing Health Endpoints...")
        
        # Test root endpoint
        success, response = self.make_request('GET', '')
        self.log_test("Root endpoint", success, response if not success else "")
        
        # Test health endpoint
        success, response = self.make_request('GET', 'health')
        self.log_test("Health endpoint", success, response if not success else "")

    def test_authentication(self):
        """Test authentication with demo credentials"""
        print("\n🔐 Testing Authentication...")
        
        # Test login with SRE credentials
        login_data = self.demo_credentials["sre"]
        success, response = self.make_request('POST', 'auth/login', login_data)
        
        if success and isinstance(response, dict) and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response.get('user', {}).get('id')
            self.log_test("SRE login", True)
            
            # Test /auth/me endpoint
            success, me_response = self.make_request('GET', 'auth/me')
            self.log_test("Get current user", success, me_response if not success else "")
            
        else:
            self.log_test("SRE login", False, response)
            return False
            
        # Test commander login (without storing token)
        commander_data = self.demo_credentials["commander"]
        success, response = self.make_request('POST', 'auth/login', commander_data)
        self.log_test("Commander login", success, response if not success else "")
        
        return True

    def test_seed_data(self):
        """Test seeding demo data"""
        print("\n🌱 Testing Seed Data...")
        
        success, response = self.make_request('POST', 'seed', expected_status=200)
        if success:
            self.log_test("Seed demo data", True)
            # Wait a moment for data to be fully seeded
            time.sleep(2)
            return True
        else:
            self.log_test("Seed demo data", False, response)
            return False

    def test_incidents_api(self):
        """Test incidents API endpoints"""
        print("\n📋 Testing Incidents API...")
        
        # Get all incidents
        success, incidents = self.make_request('GET', 'incidents')
        if success and isinstance(incidents, list):
            self.log_test("Get incidents list", True)
            incident_count = len(incidents)
            print(f"   Found {incident_count} incidents")
            
            if incident_count > 0:
                # Test getting specific incident
                incident_id = incidents[0]['id']
                success, incident_detail = self.make_request('GET', f'incidents/{incident_id}')
                self.log_test("Get incident detail", success, incident_detail if not success else "")
                
                # Test refresh correlation
                success, correlation = self.make_request('POST', f'incidents/{incident_id}/refresh-correlation')
                self.log_test("Refresh correlation", success, correlation if not success else "")
                
                # Test refresh RCA
                success, rca = self.make_request('POST', f'incidents/{incident_id}/refresh-rca')
                self.log_test("Refresh RCA", success, rca if not success else "")
                
                return incident_id
            else:
                self.log_test("Get incidents list", False, "No incidents found after seeding")
                return None
        else:
            self.log_test("Get incidents list", False, incidents)
            return None

    def test_copilot_api(self, incident_id):
        """Test AI Copilot API"""
        print("\n🤖 Testing AI Copilot...")
        
        if not incident_id:
            self.log_test("Copilot chat", False, "No incident ID available")
            return
        
        # Test copilot context
        success, context = self.make_request('GET', f'copilot/context/{incident_id}')
        self.log_test("Get copilot context", success, context if not success else "")
        
        # Test copilot chat
        chat_data = {
            "incident_id": incident_id,
            "message": "What is the root cause of this incident?"
        }
        success, chat_response = self.make_request('POST', 'copilot/chat', chat_data)
        
        if success and isinstance(chat_response, dict) and 'response' in chat_response:
            self.log_test("Copilot chat", True)
            print(f"   AI Response: {chat_response['response'][:100]}...")
        else:
            self.log_test("Copilot chat", False, chat_response)

    def test_actions_api(self, incident_id):
        """Test actions API"""
        print("\n⚡ Testing Actions API...")
        
        if not incident_id:
            self.log_test("Propose action", False, "No incident ID available")
            return
        
        # Propose an action
        action_data = {
            "incident_id": incident_id,
            "action_type": "restart_service",
            "target_ref": "svc-2"
        }
        success, action_response = self.make_request('POST', 'actions/propose', action_data)
        
        if success and isinstance(action_response, dict) and 'id' in action_response:
            action_id = action_response['id']
            self.log_test("Propose action", True)
            
            # Test get action details
            success, action_detail = self.make_request('GET', f'actions/{action_id}')
            self.log_test("Get action detail", success, action_detail if not success else "")
            
            # Test approve action (if status is pending)
            if action_response.get('status') == 'pending':
                success, approve_response = self.make_request('POST', f'actions/{action_id}/approve')
                self.log_test("Approve action", success, approve_response if not success else "")
                
                if success:
                    # Test execute action
                    success, execute_response = self.make_request('POST', f'actions/{action_id}/execute')
                    self.log_test("Execute action", success, execute_response if not success else "")
                    
                    if success:
                        # Test verify action
                        success, verify_response = self.make_request('POST', f'actions/{action_id}/verify')
                        self.log_test("Verify action", success, verify_response if not success else "")
            
        else:
            self.log_test("Propose action", False, action_response)

    def test_topology_api(self):
        """Test topology API"""
        print("\n🗺️ Testing Topology API...")
        
        success, topology = self.make_request('GET', 'topology')
        if success and isinstance(topology, dict):
            services = topology.get('services', [])
            dependencies = topology.get('dependencies', [])
            self.log_test("Get topology", True)
            print(f"   Found {len(services)} services, {len(dependencies)} dependencies")
        else:
            self.log_test("Get topology", False, topology)

    def test_dashboard_api(self):
        """Test dashboard API"""
        print("\n📊 Testing Dashboard API...")
        
        # Test dashboard stats
        success, stats = self.make_request('GET', 'dashboard/stats')
        if success and isinstance(stats, dict):
            self.log_test("Get dashboard stats", True)
            incidents_stats = stats.get('incidents', {})
            print(f"   Active incidents: {incidents_stats.get('total_active', 0)}")
        else:
            self.log_test("Get dashboard stats", False, stats)
        
        # Test recent activity
        success, activity = self.make_request('GET', 'dashboard/recent-activity')
        if success and isinstance(activity, list):
            self.log_test("Get recent activity", True)
            print(f"   Recent activities: {len(activity)}")
        else:
            self.log_test("Get recent activity", False, activity)

    def run_all_tests(self):
        """Run comprehensive test suite"""
        print("🚀 Starting Red Mantis Backend API Tests")
        print(f"Testing against: {self.base_url}")
        print("=" * 60)
        
        # Test health first
        self.test_health_check()
        
        # Test authentication
        if not self.test_authentication():
            print("\n❌ Authentication failed - stopping tests")
            return self.generate_report()
        
        # Seed data
        self.test_seed_data()
        
        # Test main APIs
        incident_id = self.test_incidents_api()
        self.test_copilot_api(incident_id)
        self.test_actions_api(incident_id)
        self.test_topology_api()
        self.test_dashboard_api()
        
        return self.generate_report()

    def generate_report(self):
        """Generate test report"""
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {len(self.failed_tests)}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        
        if self.failed_tests:
            print("\n❌ FAILED TESTS:")
            for failure in self.failed_tests:
                print(f"  • {failure['test']}: {failure['error']}")
        
        return {
            "total_tests": self.tests_run,
            "passed_tests": self.tests_passed,
            "failed_tests": self.failed_tests,
            "success_rate": (self.tests_passed/self.tests_run*100) if self.tests_run > 0 else 0
        }

def main():
    """Main test execution"""
    tester = RedMantisAPITester()
    results = tester.run_all_tests()
    
    # Return appropriate exit code
    return 0 if len(results["failed_tests"]) == 0 else 1

if __name__ == "__main__":
    sys.exit(main())